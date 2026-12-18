export default {
  poweredByHeader: false,
  env: {
    SHOP_CATALOG_BUILD: process.env.SHOP_CATALOG_BUILD === '1' || process.env.VERCEL === '1' ? '1' : '0',
  },
};
