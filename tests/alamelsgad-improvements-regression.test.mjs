import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve('.');
const readRel = (relPath) => fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');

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

test('3. New Arrivals full Dashboard control & Storefront API-first wiring', () => {
  const newArrivalsAdmin = readRel('components/admin/NewArrivalsSection.tsx');
  assert.ok(newArrivalsAdmin.includes('handleMoveEntry'));
  assert.ok(newArrivalsAdmin.includes('handleAddEntry'));
  assert.ok(newArrivalsAdmin.includes('handleRemoveEntry'));
  assert.ok(newArrivalsAdmin.includes('onSave(draftEntries)'));

  const adminLayout = readRel('components/admin/AdminLayout.tsx');
  assert.ok(adminLayout.includes("'new-arrivals'"));

  const adminDashboard = readRel('components/AdminDashboard.tsx');
  assert.ok(adminDashboard.includes('NewArrivalsSection'));
  assert.ok(adminDashboard.includes("activeSection === 'new-arrivals'"));

  const newArrivalStorefront = readRel('components/NewArrivalSection.tsx');
  assert.ok(newArrivalStorefront.includes('newArrivals'));
  assert.ok(newArrivalStorefront.includes('isNewArrivalsLoading'));
  assert.ok(!newArrivalStorefront.includes('setOffers'));
});

test('4. Promotions premium experience (Percentage + Fixed-Price Bundles + OffersView)', () => {
  const offersView = readRel('components/OffersView.tsx');
  assert.ok(offersView.includes('resolveActiveBundles'));
  assert.ok(offersView.includes('calculateProductPricing'));
  assert.ok(offersView.includes("cartItemType: 'bundle'"));

  const specialOffers = readRel('components/SpecialOffersSection.tsx');
  assert.ok(!specialOffers.includes('متوفر في المعرض والمخزن'));
  assert.ok(specialOffers.includes('resolveActiveBundles'));
  assert.ok(specialOffers.includes("navigateTo('offers')"));

  const appPage = readRel('app/page.tsx');
  assert.ok(appPage.includes("activeView === 'offers'"));
  assert.ok(appPage.includes('<OffersView />'));

  const navbar = readRel('components/Navbar.tsx');
  assert.ok(navbar.includes('nav-link-offers'));

  const detailView = readRel('components/ProductDetailView.tsx');
  assert.match(detailView, /resolveActiveOfferForProduct\(\s*product,\s*offers,\s*selectedSize\?\.id\s*\)/);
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
