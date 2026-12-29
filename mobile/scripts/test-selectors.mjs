/**
 * Shared DOM selectors for targeted Android WebView / CDP verification scripts.
 * Keeps automated tests decoupled from screen coordinates and visual layout changes.
 */
export const TAITON_TEST_SELECTORS = {
  splashTransition: '[data-testid="taiton-splash-transition"]',
  homeGalleryIntro: '#gallery-intro',
  homeHeaderBar: '[data-testid="home-header-bar"]',
  bottomNav: '[data-testid="mobile-bottom-nav"]',
  navHome: '[data-testid="mobile-nav-home"]',
  navShop: '[data-testid="mobile-nav-shop"]',
  navProfile: '[data-testid="mobile-nav-profile"]',
  shopGlassDoorOverlay: '[data-testid="shop-glass-door-transition"]',
  shopScreen: '[data-testid="shop-discovery-screen"]',
  shopBackButton: '[data-testid="shop-back-button"]',
  shopBucketButton: '[data-testid="shop-bucket-button"]',
  shopSearchInput: '[data-testid="shop-search-input"]',
  shopFilterAll: '[data-testid="shop-filter-all"]',
  shopFeedCard: '[data-testid="shop-discovery-screen"] article.taiton-crystal-card',
  detailHeroBox: '[data-testid="product-detail-hero-box"]',
  detailBackButton: '[data-testid="detail-back-button"]',
  detailBucketButton: '[data-testid="detail-bucket-button"]',
  detailAddToBucketButton: '[data-testid="detail-add-to-bucket-button"]',
  detailBucketQty: '[data-testid="detail-bucket-qty"]',
  detailBucketInc: '[data-testid="detail-bucket-inc"]',
  detailBucketDec: '[data-testid="detail-bucket-dec"]',
  detailRequestQuotationBtn: '[data-testid="detail-request-quotation-btn"]',
  bucketBackButton: '[data-testid="bucket-back-button"]',
  bucketItemQty: '[data-testid="bucket-item-qty"]',
  bucketQtyInc: '[data-testid="bucket-qty-inc"]',
  bucketQtyDec: '[data-testid="bucket-qty-dec"]',
  bucketConfirmFooter: '[data-testid="bucket-confirm-footer"]',
  profileScreen: '[data-testid="customer-profile-screen"]',
};
