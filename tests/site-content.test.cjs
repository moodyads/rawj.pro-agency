const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const index = read('index.html');
const english = read('en/index.html');
const checkout = read('checkout.html');
const checkoutUsd = read('checkout-usd.html');
const paymobWorker = read('cloudflare/agency-paymob-usd-worker.js');
const services = read('services.html');
const serviceNamesAr = ['استراتيجية النمو الرقمي', 'الإعلانات المدفوعة', 'المحتوى والسوشيال', 'تهيئة محركات البحث SEO', 'تحسين المتجر والتحويل', 'التحليلات والتقارير'];
const serviceNamesEn = ['Digital growth strategy', 'Paid advertising', 'Content and social', 'Search engine optimization', 'Store and conversion optimization', 'Analytics and reporting'];

test('Arabic homepage follows the unified ecommerce agency structure', () => {
  assert.match(index, /<html lang="ar" dir="rtl">/);
  assert.match(index, /تسويق متكامل/);
  for (const name of serviceNamesAr) assert.match(index, new RegExp(name));
  const order = ['id="services"', 'id="process"', 'id="package"', 'id="why-us"', 'id="faq"', 'id="consultation"'];
  let previous = -1;
  for (const marker of order) {
    const position = index.indexOf(marker);
    assert.ok(position > previous, `${marker} is missing or out of order`);
    previous = position;
  }
  assert.doesNotMatch(index, /pain-bg|stats-grid|service-clarity|sticky-bar|ROAS|CAC|CRO/);
});

test('Arabic and English homepages have canonical language relationships', () => {
  assert.match(index, /<link rel="canonical" href="https:\/\/agency\.rawj\.pro\/">/);
  assert.match(index, /hreflang="en" href="https:\/\/agency\.rawj\.pro\/en\/"/);
  assert.match(english, /<html lang="en" dir="ltr">/);
  assert.match(english, /<link rel="canonical" href="https:\/\/agency\.rawj\.pro\/en\/">/);
  assert.match(english, /hreflang="ar" href="https:\/\/agency\.rawj\.pro\/"/);
  for (const name of serviceNamesEn) assert.match(english, new RegExp(name));
  assert.match(english, /Policies in Arabic/);
  assert.match(read('sitemap.xml'), /https:\/\/agency\.rawj\.pro\/en\//);
});

test('lead forms keep the delivery address off the form and retain qualification fields', () => {
  for (const page of [index, english]) {
    assert.match(page, /class="lead-form" method="post"/);
    assert.doesNotMatch(page, /formsubmit\.co/);
    assert.match(page, /name="website"/);
    assert.doesNotMatch(page, /name="_cc"/);
    assert.match(page, /data-name/);
    assert.match(page, /data-phone/);
    assert.match(page, /data-country/);
  }
  assert.match(index, /id="country"/);
  assert.match(index, /id="stage"/);
  assert.match(english, /id="en-country"/);
});

test('structured data is valid and exposes all six service groups', () => {
  const match = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'JSON-LD block is missing');
  const data = JSON.parse(match[1]);
  const business = data.find((item) => item['@type'] === 'ProfessionalService');
  assert.equal(business.alternateName, 'RAWJ PRO');
  assert.equal(business.taxID, '781-604-451');
  assert.equal(business.identifier.value, '3399');
  assert.equal(business.address.streetAddress, '90 شارع الكنيسة، قسم المنيا');
  assert.equal(business.address.addressLocality, 'المنيا');
  assert.equal(business.address.addressRegion, 'المنيا');
  assert.equal(business.address.addressCountry, 'EG');
  assert.equal(business.contactPoint.email, 'info@rawj.pro');
  assert.equal(business.hasOfferCatalog.itemListElement.length, 6);
});

test('public pages describe the service without exposing a checkout link or price', () => {
  for (const name of serviceNamesAr) assert.match(services, new RegExp(name));
  for (const page of [index, english, services]) {
    assert.match(page, /data-market-offer hidden/);
    assert.match(page, /data-market-price/);
    assert.doesNotMatch(page, /10,000|href="\/checkout\.html"/);
  }
  assert.match(services, /لا يوجد خصم أو تجديد تلقائي/);
  assert.match(services, /خدمة رقمية بالكامل/);
  assert.doesNotMatch(services, /Services &amp; Workflow|english-service|language-divider/);
});

test('both direct payment pages are available to reviewers but excluded from search', () => {
  for (const page of [checkout, checkoutUsd]) assert.match(page, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(read('sitemap.xml'), /checkout(?:-usd)?\.html/);
});

test('Egypt checkout creates a live EGP Paymob intention after submission', () => {
  assert.doesNotMatch(checkout, /data-eg-only|egypt\.js|region-status|country\.is/);
  assert.match(checkout, /<h1>إتمام الطلب<\/h1>/);
  assert.match(checkout, /id="checkout-egp-form"/);
  assert.match(checkout, /data-paymob-endpoint="https:\/\/agency-paymob-usd\.moodyads\.workers\.dev\/intention\/egp"/);
  for (const field of ['checkout-first-name', 'checkout-last-name', 'checkout-email', 'checkout-phone']) {
    assert.match(checkout, new RegExp(`id="${field}"[^>]*required`), `${field} must be required`);
  }
  assert.match(checkout, /10,000 EGP/);
  assert.match(checkout, /type="submit">الانتقال للدفع/);
  assert.match(checkout, /class="checkout-payment-error"[^>]*hidden/);
  assert.match(checkout, /checkout-paymob\.js/);
  assert.doesNotMatch(checkout, /200 USD|formsubmit\.co|غير متاح حاليًا|checkout-usd\.js/);
});

test('USD checkout requests Paymob only after customer submission', () => {
  assert.match(checkoutUsd, /<h1>إتمام الطلب<\/h1>/);
  assert.match(checkoutUsd, /200 USD/);
  assert.match(checkoutUsd, /id="checkout-usd-form"/);
  assert.match(checkoutUsd, /data-paymob-endpoint="https:\/\/agency-paymob-usd\.moodyads\.workers\.dev\/intention\/usd"/);
  for (const field of ['checkout-usd-first-name', 'checkout-usd-last-name', 'checkout-usd-email', 'checkout-usd-phone']) {
    assert.match(checkoutUsd, new RegExp(`id="${field}"[^>]*required`), `${field} must be required`);
  }
  assert.match(checkoutUsd, /شهر واحد/);
  assert.match(checkoutUsd, /id="policy-consent"[^>]*required/);
  assert.match(checkoutUsd, /type="submit">الانتقال للدفع/);
  assert.match(checkoutUsd, /class="checkout-payment-error"[^>]*hidden/);
  assert.match(checkoutUsd, /checkout-paymob\.js/);
  assert.doesNotMatch(checkoutUsd, /اختبار تفعيل Paymob|نتيجة آخر محاولة|Paymob API error/);
  assert.doesNotMatch(checkoutUsd, /egy_(?:sk|pk)_test_[A-Za-z0-9]+|PAYMOB_(?:SECRET|PUBLIC)_KEY/);
  assert.doesNotMatch(checkoutUsd, /card_number|cvv|cvc|رقم البطاقة|رمز التحقق/);
});

test('Paymob worker keeps the two offers distinct', () => {
  assert.match(paymobWorker, /'\/intention\/egp': \{ code: 'egp', amount: 1000000, currency: 'EGP'/);
  assert.match(paymobWorker, /'\/intention\/usd': \{ code: 'usd', amount: 20000, currency: 'USD'/);
  assert.match(paymobWorker, /payment_methods: \[Number\(env\.PAYMOB_INTEGRATION_ID\)\]/);
  assert.match(paymobWorker, /accept\.paymob\.com\/v1\/intention\//);
  assert.match(paymobWorker, /notification_url: TRANSACTION_PROCESSED_URL/);
  assert.match(paymobWorker, /redirection_url: TRANSACTION_RESPONSE_URL/);
});

test('Paymob callbacks are public, HMAC-verified, and customer friendly', () => {
  assert.match(paymobWorker, /\/callbacks\/transaction-processed/);
  assert.match(paymobWorker, /\/callbacks\/transaction-response/);
  assert.match(paymobWorker, /PAYMOB_HMAC_SECRET/);
  assert.match(paymobWorker, /SHA-512/);
  assert.match(paymobWorker, /Invalid HMAC signature/);
  assert.match(paymobWorker, /تم الدفع بنجاح/);
  assert.match(paymobWorker, /لم تكتمل عملية الدفع/);
  assert.match(paymobWorker, /تعذر التحقق من النتيجة/);
});

test('all public Arabic pages share the unified visual shell and merchant details', () => {
  const pages = ['about.html', 'contact.html', 'services.html', 'terms.html', 'privacy.html', 'refund.html', 'shipping.html', 'checkout.html', 'checkout-usd.html'];
  for (const file of pages) {
    const page = read(file);
    assert.match(page, /class="site-header rawj-site-header"/, `${file} unified header is missing`);
    assert.match(page, /class="site-footer rawj-site-footer"/, `${file} unified footer is missing`);
    assert.match(page, /\/style\.css\?v=/, `${file} unified stylesheet is missing`);
    assert.match(page, /info@rawj\.pro/, `${file} email is missing`);
    assert.match(page, /\+20 105 084 5080/, `${file} phone is missing`);
    assert.match(page, /90 شارع الكنيسة، قسم المنيا، المنيا، مصر/, `${file} registered address is missing`);
    assert.match(page, /رقم التسجيل الضريبي:[^<]*<bdi>781-604-451<\/bdi>/, `${file} tax registration is missing`);
    assert.match(page, /رقم السجل التجاري:[^<]*<bdi>3399<\/bdi>/, `${file} commercial registration is missing`);
    assert.doesNotMatch(page, /policy-header|policy-footer/, `${file} uses the old visual shell`);
  }
});

test('founder personal data and obsolete business details are absent from public pages', () => {
  const publicPages = ['index.html', 'en/index.html', 'about.html', 'contact.html', 'services.html', 'terms.html', 'privacy.html', 'refund.html', 'shipping.html', 'checkout.html', 'checkout-usd.html', '404.html'];
  const content = publicPages.map(read).join('\n');
  assert.doesNotMatch(content, /moodysameh|yasminfaried|مودي|سامح|فؤاد|فوّاد/i);
  assert.doesNotMatch(content, /المعادي، القاهرة، مصر|Maadi, Cairo, Egypt/);
  assert.doesNotMatch(content, /900 شارع الكنيسة|900 Al-Kenisa Street|مدينة المنيا|محافظة المنيا|Minya City|Minya Governorate/);
});

test('Saudi-only proof, geo blocking, and fabricated testimonials cannot return', () => {
  const pages = [index, english, services].join('\n');
  assert.doesNotMatch(pages, /ar-SA|geo\.region|geo\.placename|AggregateRating|data-eg-only|egypt\.js|country\.is/);
  assert.doesNotMatch(pages, /خالد العتيبي|سارة المطيري|عبدالرحمن الغامدي|نورة الشمري|فيصل الدوسري|فاطمة الحربي/);
  assert.doesNotMatch(pages, /mada\.webp|stc\.webp|tgara\.webp|a3mal\.webp|avatar_(?:male|female)\.webp/);
});

test('required local assets and generated photos are valid', () => {
  for (const file of ['style.css', 'policies.css', 'site.js', 'checkout-paymob.js', 'logo.webp', 'smalll.webp', 'img2.webp', 'img4.webp', 'visa.webp', 'master.webp']) {
    assert.ok(existsSync(join(root, file)), `${file} is missing`);
  }
  for (const file of ['img2.webp', 'img4.webp']) {
    const bytes = readFileSync(join(root, file));
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(bytes.length > 20_000, `${file} appears unexpectedly small`);
  }
});

test('Agency footer stays independent without cross-sector links or injected navigation', () => {
  const pages = ['index.html', 'en/index.html', 'about.html', 'contact.html', 'services.html', 'terms.html', 'privacy.html', 'refund.html', 'shipping.html', 'checkout.html', 'checkout-usd.html', '404.html'];
  for (const file of pages) {
    const page = read(file);
    const footer = page.match(/<footer\b[\s\S]*?<\/footer>/)[0];
    assert.doesNotMatch(footer, /company-network|https:\/\/(?:software\.|consulting\.)?rawj\.pro(?:\/|["'])/, file);
    assert.match(footer, /mailto:info@rawj\.pro/, file);
    assert.match(footer, /rawj-site-footer/, file);
    if (file !== '404.html') {
      assert.match(footer, /href="\/privacy.html"/, file);
      assert.match(footer, /href="\/terms.html"/, file);
    }
  }
  assert.doesNotMatch(read('site.js'), /company-network|software\.rawj|consulting\.rawj/);
});
