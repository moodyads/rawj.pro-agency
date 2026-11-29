document.addEventListener('DOMContentLoaded', function () {
  var marketOffers = document.querySelectorAll('[data-market-offer]');
  if (marketOffers.length) {
    fetch('https://agency-paymob-usd.moodyads.workers.dev/market-offer', { cache: 'no-store', credentials: 'omit' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        var offer = data && data.offer;
        if (!offer || offer.currency !== 'EGP' || !Number.isSafeInteger(offer.amount) || offer.amount <= 0) return;
        marketOffers.forEach(function (section) {
          var price = section.querySelector('[data-market-price]');
          var link = section.querySelector('[data-market-checkout]');
          price.textContent = new Intl.NumberFormat('en-US').format(offer.amount) + ' EGP';
          link.href = '/checkout.html';
          section.hidden = false;
        });
      })
      .catch(function () { /* The public enquiry option remains available. */ });
  }

  var toggle = document.querySelector('[data-menu-toggle]');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    function closeMenu(restoreFocus) {
      nav.classList.remove('open', 'is-open');
      toggle.setAttribute('aria-expanded', 'false');
      if (restoreFocus) toggle.focus();
    }
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        closeMenu(false);
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) closeMenu(true);
    });
    document.addEventListener('click', function (event) {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu(false);
    });
    window.matchMedia('(min-width: 1081px)').addEventListener('change', function (event) {
      if (event.matches) closeMenu(false);
    });
  }

  document.querySelectorAll('.faq-question').forEach(function (button) {
    button.addEventListener('click', function () {
      var item = button.closest('.faq-item');
      var open = item.classList.toggle('open');
      button.setAttribute('aria-expanded', String(open));
    });
  });

  document.querySelectorAll('.lead-form').forEach(function (form) {
    var submitting = false;
    var button = form.querySelector('button[type="submit"]');
    var success = form.querySelector('.form-success');
    var failure = form.querySelector('.lead-submit-error');
    button.disabled = false;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (submitting) return;
      var valid = true;
      var name = form.querySelector('[data-name]');
      var phone = form.querySelector('[data-phone]');
      var country = form.querySelector('[data-country]');
      var internationalPhone = phone.value.trim().replace(/[\u0660-\u0669\u06f0-\u06f9]/g, function (digit) {
        return String(digit.charCodeAt(0) & 15);
      });
      var digits = internationalPhone.replace(/\D/g, '');

      success.style.display = 'none';
      failure.hidden = true;
      form.querySelectorAll('.field-error').forEach(function (error) { error.style.display = 'none'; });
      if (name.value.trim().length < 2) {
        name.closest('.field').querySelector('.field-error').style.display = 'block';
        valid = false;
      }
      if (!/^\+[1-9][0-9 ()-]+$/.test(internationalPhone) || digits.length < 8 || digits.length > 15) {
        phone.closest('.field').querySelector('.field-error').style.display = 'block';
        valid = false;
      }
      if (!country.value) {
        country.closest('.field').querySelector('.field-error').style.display = 'block';
        valid = false;
      }
      if (!valid || !form.reportValidity()) return;

      submitting = true;
      button.disabled = true;
      try {
        var fields = new FormData(form);
        var message = [
          'Business country: ' + country.value,
          fields.get('storeStage') && 'Store stage: ' + fields.get('storeStage'),
          fields.get('storeUrl') && 'Store URL: ' + fields.get('storeUrl')
        ].filter(Boolean).join('\n');
        var result = await fetch('https://rawj.pro/api/contact', {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({
            name: name.value.trim(), phone: internationalPhone, source: 'agency', service: 'consulting',
            message: message, consent: true, website: fields.get('website') || ''
          }),
          signal: AbortSignal.timeout(25000)
        });
        var receipt = await result.json();
        if (result.status !== 202 || receipt.accepted !== true) throw new Error('Lead not accepted');
        form.reset();
        success.style.display = 'block';
      } catch (error) {
        failure.hidden = false;
      } finally {
        button.disabled = false;
        submitting = false;
      }
    });
  });

  document.querySelectorAll('.checkout-form').forEach(function (form) {
    var submitted = false;
    var frame = document.getElementById(form.getAttribute('data-frame'));
    var success = form.querySelector('.form-success');
    var submitButton = form.querySelector('.checkout-submit');
    var originalButtonText = submitButton ? submitButton.textContent : '';

    function setFieldState(field, valid) {
      var wrapper = field.closest('.checkout-field');
      var error = wrapper ? wrapper.querySelector('.field-error') : null;
      field.setAttribute('aria-invalid', String(!valid));
      if (error) error.style.display = valid ? 'none' : 'block';
      return valid;
    }

    form.addEventListener('submit', function (event) {
      var firstName = form.querySelector('[data-checkout-first-name]');
      var lastName = form.querySelector('[data-checkout-last-name]');
      var email = form.querySelector('[data-checkout-email]');
      var phone = form.querySelector('[data-checkout-phone]');
      var consent = form.querySelector('#policy-consent');
      var consentError = form.querySelector('.consent-error');
      var digits = phone.value.replace(/\D/g, '');
      var valid = true;

      if (success) success.style.display = 'none';
      valid = setFieldState(firstName, firstName.value.trim().length >= 2) && valid;
      valid = setFieldState(lastName, lastName.value.trim().length >= 2) && valid;
      valid = setFieldState(email, email.value.trim() !== '' && email.validity.valid) && valid;
      valid = setFieldState(phone, digits.length >= 8 && digits.length <= 15) && valid;

      if (consentError) consentError.style.display = consent.checked ? 'none' : 'block';
      consent.setAttribute('aria-invalid', String(!consent.checked));
      valid = consent.checked && valid;

      if (!valid) {
        event.preventDefault();
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      submitted = true;
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'جارٍ تأكيد الطلب...';
      }
    });

    if (frame) {
      frame.addEventListener('load', function () {
        if (!submitted) return;
        form.reset();
        form.querySelectorAll('[aria-invalid]').forEach(function (field) { field.removeAttribute('aria-invalid'); });
        if (success) success.style.display = 'block';
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText;
        }
        submitted = false;
      });
    }
  });
});
