import { Link } from 'react-router';
import { inStock, money } from '../lib/format';
import type { Product } from '../lib/types';
import { ProductImage } from './ui';

export function ProductCard({ product }: { product: Product }) {
  const available = inStock(product);
  const hasDiscount = product.compare_at_price != null && product.compare_at_price > product.price;
  const fromPrice = product.options.some((o) => o.price != null)
    ? Math.min(product.price, ...product.options.map((o) => (o.price == null ? product.price : o.price)))
    : null;

  return (
    <article className={available ? 'card product-card' : 'card product-card is-out'}>
      <Link to={`/p/${product.id}`} className="product-card-media" tabIndex={-1} aria-hidden="true">
        <ProductImage src={product.images[0]} alt="" category={product.category} />
        {!available && <span className="tag tag-dark">غير متاح</span>}
        {available && product.badge && <span className="tag">{product.badge}</span>}
      </Link>
      <div className="product-card-body">
        <h3 className="product-card-name">
          <Link to={`/p/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="price-row">
          {fromPrice != null && fromPrice < product.price ? (
            <span className="price">
              <span className="price-from">يبدأ من</span> {money(fromPrice)}
            </span>
          ) : (
            <span className="price">{money(product.price)}</span>
          )}
          {hasDiscount && fromPrice == null && (
            <s className="price-old" aria-label={`السعر قبل الخصم ${money(product.compare_at_price)}`}>
              {money(product.compare_at_price)}
            </s>
          )}
        </p>
        <Link to={`/p/${product.id}`} className="btn btn-dark btn-block btn-sm">
          عرض المنتج
        </Link>
      </div>
    </article>
  );
}
