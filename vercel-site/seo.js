/* Satvik Urja: what search engines and shared links read on the product and
   category pages. Their content comes from the catalogue, so it is set here. */
(function () {
  const SITE = 'https://www.satvikurja.com/';
  const abs = (path) => new URL(path, SITE).href;
  const page = location.pathname.split('/').pop().replace(/\.html$/, '');
  const params = new URLSearchParams(location.search);

  function set(selector, tag, attributes) {
    let el = document.head.querySelector(selector);
    if (!el) document.head.append(el = document.createElement(tag));
    Object.entries(attributes).forEach(([k, v]) => el.setAttribute(k, v));
  }
  const og = (name, content) => set(`meta[property="og:${name}"]`, 'meta', { property: `og:${name}`, content });

  function describe({ title, description, url, image }) {
    document.title = title;
    set('link[rel="canonical"]', 'link', { rel: 'canonical', href: url });
    set('meta[name="description"]', 'meta', { name: 'description', content: description });
    og('title', title);
    og('description', description);
    og('url', url);
    if (image) og('image', image);
  }

  function data(id, value) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('script');
      el.type = 'application/ld+json';
      el.id = id;
      document.head.append(el);
    }
    el.textContent = JSON.stringify({ '@context': 'https://schema.org', ...value });
  }
  const breadcrumb = (...steps) => data('seoBreadcrumb', {
    '@type': 'BreadcrumbList',
    itemListElement: [['Home', SITE], ...steps].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  });

  const CATEGORIES = {
    rudraksha: ['Rudraksha Beads', '1, 4 and 7 Mukhi and Gauri Shankar Rudraksha beads, lab certified and energized in Kashi. Free insured delivery across India.'],
    mala: ['Japa Malas', 'Japa malas in Nepal Rudraksha, Karungali and Sphatik, energized in Kashi. Free insured delivery across India.'],
    bracelet: ['Spiritual Bracelets', 'Navratna, Tiger Eye, Pyrite and Rudraksha bracelets for daily wear, energized in Kashi. Free insured delivery across India.'],
    gemstone: ['Vedic Gemstones', 'Lab-certified Ceylon gemstones: unheated Pukhraj (yellow sapphire) and royal-blue Neelam (blue sapphire). Free insured delivery across India.'],
    yantra: ['Yantras for Home & Business', '3D Meru Shri Yantra with a gold finish for the home temple and office, crafted and energized in Kashi. Free insured delivery across India.'],
    puja: ['Puja Essentials & Gift Hampers', 'Kashi puja box with a hammered copper diya, Loban cups and Gangajal for daily puja. Free insured delivery across India.'],
  };
  const categoryUrl = (cat) => abs(`category.html?cat=${cat}`);

  if (page === 'category') {
    const cat = params.get('for') ? '' : params.get('cat');
    const known = Object.hasOwn(CATEGORIES, cat) && CATEGORIES[cat];
    // Collections by intention, stone or planet repeat the same products, so
    // they point to the full list.
    describe(known
      ? { title: `${known[0]} | Satvik Urja`, description: known[1], url: categoryUrl(cat) }
      : { title: document.title, description: document.querySelector('meta[name="description"]').content, url: abs('category.html') });
    if (known) breadcrumb(['All Products', abs('category.html')], [known[0], categoryUrl(cat)]);
    else breadcrumb(['All Products', abs('category.html')]);
  }

  if (page === 'product' && typeof product !== 'undefined' && product) {
    const url = abs(`product.html?id=${encodeURIComponent(product.id)}`);
    const image = abs(product.image);
    const title = `${product.name} | Satvik Urja`;
    describe({ title, description: product.desc, url, image });
    og('type', 'product');

    const known = CATEGORIES[product.category];
    breadcrumb(...(known ? [[known[0], categoryUrl(product.category)]] : []), [product.name, url]);

    const days = (minValue, maxValue) => ({ '@type': 'QuantitativeValue', minValue, maxValue, unitCode: 'DAY' });
    const item = {
      '@type': 'Product',
      name: product.name,
      description: product.desc,
      sku: product.id,
      image: [image],
      brand: { '@type': 'Brand', name: 'Satvik Urja' },
      offers: {
        '@type': 'Offer',
        url,
        price: product.price,
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@id': `${SITE}#store` },
        // The same terms as shipping.html and refunds.html: change them together.
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' },
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
          deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: days(0, 1), transitTime: days(2, 6) },
        },
        hasMerchantReturnPolicy: {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'IN',
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 7,
          returnMethod: 'https://schema.org/ReturnByMail',
          returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
        },
      },
    };
    data('seoProduct', item);

    // product.js calls this with approved customer reviews only. The sample
    // reviews and ratings must never be given to search engines.
    window.seoRating = (average, count) => {
      if (count) data('seoProduct', { ...item, aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(average.toFixed(1)), reviewCount: count } });
    };
  }
})();
