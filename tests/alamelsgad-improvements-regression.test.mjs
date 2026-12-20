import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT_DIR = path.resolve('.');
const readRel = (relPath) => fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');

function loadTsModule(relPath) {
  const ts = require('typescript');
  const source = readRel(relPath);
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, require, mod);
  return mod.exports;
}

test('1. Category-Subcategory strict One-to-Many relationship (no array index fallbacks)', () => {
  const productsSection = readRel('components/admin/ProductsSection.tsx');
  assert.doesNotMatch(productsSection, /findIndex\s*\([^)]*\)\s*\+\s*1/);
  assert.ok(!productsSection.includes("'cat-turkish'"));
  assert.match(productsSection, /subcategoryService\s*\.\s*getSubcategories/);
  assert.ok(productsSection.includes('لا توجد أقسام فرعية مسجلة تحت هذا التصنيف الرئيسي'));

  const subcatsSection = readRel('components/admin/SubcategoriesSection.tsx');
  assert.doesNotMatch(subcatsSection, /idx\s*\+\s*1/);

  const overviewSection = readRel('components/admin/OverviewSection.tsx');
  assert.doesNotMatch(overviewSection, /idx\s*\+\s*1/);

  const store = readRel('lib/store.tsx');
  assert.match(store, /category_id:\s*validCategoryId/);
});

test('2. Admin Dashboard product table & cards cleanup (no fake stock/featured UI)', () => {
  const productsSection = readRel('components/admin/ProductsSection.tsx');
  assert.ok(!productsSection.includes('المخزون والتمييز'));
  assert.ok(!productsSection.includes('متوفر بالمخزن'));
  assert.ok(!productsSection.includes('نفد المخزون'));
  assert.ok(!productsSection.includes('onToggleFeatured(p.id)'));

  const categoriesSection = readRel('components/admin/CategoriesSection.tsx');
  assert.ok(!categoriesSection.includes('ظاهر بالمتجر'));

  const overviewSection = readRel('components/admin/OverviewSection.tsx');
  assert.ok(overviewSection.includes('isOfferActive(o)'));
});

test('3. New Arrivals homepage restoration & individual Dashboard table toggle column', () => {
  assert.ok(
    !fs.existsSync(path.join(ROOT_DIR, 'components', 'admin', 'NewArrivalsSection.tsx')),
    'Duplicate standalone NewArrivalsSection screen must be removed'
  );

  const productsSection = readRel('components/admin/ProductsSection.tsx');
  assert.ok(productsSection.includes('وصل حديثاً'));
  assert.ok(productsSection.includes('New Arrivals'));
  assert.ok(productsSection.includes('handleToggleProductNewArrival'));
  assert.ok(productsSection.includes('togglingNewArrivalKeys'));
  assert.ok(productsSection.includes('role="switch"'));

  const adminLayout = readRel('components/admin/AdminLayout.tsx');
  assert.ok(!adminLayout.includes("'new-arrivals'"));

  const adminDashboard = readRel('components/AdminDashboard.tsx');
  assert.ok(adminDashboard.includes('toggleNewArrival'));
  assert.ok(!adminDashboard.includes("activeSection === 'new-arrivals'"));

  const newArrivalStorefront = readRel('components/NewArrivalSection.tsx');
  assert.ok(newArrivalStorefront.includes('newArrivals'));
  assert.ok(newArrivalStorefront.includes('isNewArrivalsLoading'));
  assert.ok(newArrivalStorefront.includes('تشكيلة وصل حديثاً قيد التجهيز'));
  assert.ok(!newArrivalStorefront.includes('setOffers'));
});

test('4. Promotions 2-step navigation (Promotion Cards -> /offers/[id] -> Only promotion products)', () => {
  const offersView = readRel('components/OffersView.tsx');
  assert.ok(offersView.includes('resolveOfferCardPreview'));
  assert.ok(offersView.includes("navigateTo('offer-detail'"));
  assert.ok(offersView.includes('اكتشف العرض'));

  const specialOffers = readRel('components/SpecialOffersSection.tsx');
  assert.ok(!specialOffers.includes('متوفر في المعرض والمخزن'));
  assert.ok(specialOffers.includes('resolveOfferCardPreview'));
  assert.ok(specialOffers.includes("navigateTo('offer-detail'"));
  assert.ok(specialOffers.includes("navigateTo('offers')"));

  const offerDetailView = readRel('components/OfferDetailView.tsx');
  assert.ok(offerDetailView.includes('resolveOfferDetailProducts'));
  assert.ok(offerDetailView.includes('resolveActiveBundles'));
  assert.ok(offerDetailView.includes('isOfferActive'));
  assert.ok(offerDetailView.includes("offerService"));

  const offerUtils = readRel('lib/offerUtils.ts');
  assert.ok(offerUtils.includes('export function resolveOfferDetailProducts'));
  assert.ok(offerUtils.includes('export function resolveOfferCardPreview'));

  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'app', 'offers', 'page.tsx')));
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'app', 'offers', '[id]', 'page.tsx')));

  const appPage = readRel('app/page.tsx');
  assert.ok(appPage.includes('SecondaryStorefrontView'));

  const navbar = readRel('components/Navbar.tsx');
  assert.ok(navbar.includes('nav-link-offers'));
  assert.ok(navbar.includes("activeView === 'offer-detail'"));

  const detailView = readRel('components/ProductDetailView.tsx');
  assert.match(detailView, /resolveActiveOfferForProduct\(\s*product,\s*offers,\s*isArawalProduct\s*\?\s*null\s*:\s*selectedSize\?\.id\s*\)/);
  assert.match(detailView, /resolveActiveOfferForProduct\(\s*product,\s*offers,\s*s\.id\s*\)/);
  assert.ok(detailView.includes('resolveActiveBundles'));
});

test('5. Website Footer includes clickable Agentiknet credit in new tab', () => {
  const footer = readRel('components/Footer.tsx');
  assert.ok(footer.includes('https://www.agentiknet.com/'));
  assert.ok(footer.includes('Agentiknet'));
  assert.ok(footer.includes('target="_blank"'));
  assert.ok(footer.includes('rel="noopener noreferrer"'));
});

test('6. Offer status toggle RTL alignment & Cairo date scheduling validation', () => {
  const offersSection = readRel('components/admin/OffersSection.tsx');
  assert.ok(offersSection.includes('role="switch"'));
  assert.ok(offersSection.includes('dir="ltr"'));
  assert.ok(offersSection.includes('aria-checked={isActive}'));
  assert.ok(offersSection.includes('businessStartOfDayIso'));
  assert.ok(offersSection.includes('businessEndOfDayIso'));
  assert.ok(offersSection.includes('endsAt < startsAt'));
});

test('7. New Arrivals toggle proxy trailing-slash preservation & HTML error sanitization', () => {
  const errorsMod = loadTsModule('lib/api/errors.ts');
  const html404 =
    '<!doctype html><html lang="en"><head><title>Not Found</title></head><body><h1>Not Found</h1><p>The requested resource was not found on this server.</p></body></html>';

  assert.equal(errorsMod.isHtmlErrorString(html404), true);
  assert.equal(errorsMod.isHtmlErrorString('{"detail": "Invalid"}'), false);

  const origConsoleError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args);
  try {
    const normalized404 = errorsMod.normalizeApiError(html404, 404);
    assert.equal(normalized404.status, 404);
    assert.ok(!normalized404.message.includes('<html'));
    assert.ok(!normalized404.message.includes('The requested resource was not found on this server'));
    assert.match(normalized404.message, /404/);

    const normalized502 = errorsMod.normalizeApiError('<html><body><h1>Bad Gateway</h1></body></html>', 502);
    assert.equal(normalized502.status, 502);
    assert.ok(!normalized502.message.includes('<html'));
  } finally {
    console.error = origConsoleError;
  }
  assert.ok(logged.length >= 2, 'HTML error diagnostics must be logged to developer console');

  const routeProxy = readRel('app/api/[...path]/route.ts');
  assert.ok(routeProxy.includes('forwardedPath'));
  assert.match(routeProxy, /rawForwardedPath\.endsWith\(['"]\/['"]\)/);

  const apiClient = readRel('lib/api/client.ts');
  assert.ok(apiClient.includes('[ApiClient Non-JSON Error]'));

  const productsSection = readRel('components/admin/ProductsSection.tsx');
  assert.ok(productsSection.includes('تعذر تحديث حالة وصل حديثاً. يرجى المحاولة مرة أخرى.'));
  assert.ok(!productsSection.includes("err.message || 'تعذر") || productsSection.includes('isHtmlErrorString'));
  assert.ok(productsSection.includes("key={`${p.isArawal ? 'arwal' : 'product'}-${p.id}`}"));

  const newArrivalStorefront = readRel('components/NewArrivalSection.tsx');
  assert.ok(newArrivalStorefront.includes("key={`${product.isArawal ? 'arwal' : 'product'}-${product.id}`}"));
});

test('8. Text-first promotion cards remove images on SpecialOffersSection and OffersView while keeping detail product images', () => {
  const offerPromoCard = readRel('components/OfferPromoCard.tsx');
  assert.ok(!offerPromoCard.includes('ProductCardImage'));
  assert.ok(!/<img\b/.test(offerPromoCard));
  assert.ok(offerPromoCard.includes('primaryValue'));
  assert.ok(offerPromoCard.includes('includedCountText'));

  const offersView = readRel('components/OffersView.tsx');
  assert.ok(offersView.includes('OfferPromoCard'));
  assert.ok(!offersView.includes('ProductCardImage'));
  assert.ok(!/<img\b/.test(offersView));

  const specialOffers = readRel('components/SpecialOffersSection.tsx');
  assert.ok(specialOffers.includes('OfferPromoCard'));
  assert.ok(!specialOffers.includes('ProductCardImage'));
  assert.ok(!/<img\b/.test(specialOffers));

  const offerUtils = readRel('lib/offerUtils.ts');
  assert.ok(!offerUtils.includes('previewImage'));

  const offerDetailView = readRel('components/OfferDetailView.tsx');
  assert.ok(offerDetailView.includes('ProductCardImage'), 'Offer detail page must still show product images');
});
