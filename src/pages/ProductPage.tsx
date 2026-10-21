import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Breadcrumbs, ErrorState, ProductImage, QuantityStepper, Spinner } from '../components/ui';
import { fetchProduct } from '../lib/api';
import { useCart } from '../lib/cart';
import { inStock, money, priceFor, setTitle, textBlocks } from '../lib/format';
import { minShippingFee, useStore } from '../lib/store';
import { CATEGORIES, type Category, type Product } from '../lib/types';
import NotFound from './NotFound';

function useSwipe(onNext: () => void, onPrev: () => void) {
  const start = useRef<number | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      start.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: TouchEvent) => {
      if (start.current == null) return;
      const dx = e.changedTouches[0].clientX - start.current;
      start.current = null;
      if (Math.abs(dx) < 40) return;
      // RTL: swiping toward the right moves forward.
      if (dx > 0) onNext();
      else onPrev();
    },
  };
}

function Lightbox({
  images,
  index,
  onIndex,
  onClose,
  alt,
}: {
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  alt: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const next = useCallback(() => onIndex((index + 1) % images.length), [index, images.length, onIndex]);
  const prev = useCallback(() => onIndex((index - 1 + images.length) % images.length), [index, images.length, onIndex]);
  const swipe = useSwipe(next, prev);

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') next();
      if (e.key === 'ArrowRight') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, next, prev]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="صور المنتج" onClick={onClose}>
      <button ref={closeRef} type="button" className="lightbox-close" onClick={onClose} aria-label="اقفل">
        <Icon name="close" size={26} />
      </button>
      <img src={images[index]} alt={alt} onClick={(e) => e.stopPropagation()} {...swipe} />
      {images.length > 1 && (
        <>
          <button type="button" className="lightbox-nav prev" onClick={(e) => (e.stopPropagation(), prev())} aria-label="الصورة السابقة">
            <Icon name="chevronRight" size={28} />
          </button>
          <button type="button" className="lightbox-nav next" onClick={(e) => (e.stopPropagation(), next())} aria-label="الصورة التالية">
            <Icon name="chevronLeft" size={28} />
          </button>
          <p className="lightbox-count">
            {index + 1} / {images.length}
          </p>
        </>
      )}
    </div>
  );
}

function Gallery({ images, name, category }: { images: string[]; name: string; category: Category }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const count = images.length;
  const next = () => setIndex((i) => (i + 1) % Math.max(count, 1));
  const prev = () => setIndex((i) => (i - 1 + Math.max(count, 1)) % Math.max(count, 1));
  const swipe = useSwipe(next, prev);
  const closeZoom = useCallback(() => setZoom(false), []);

  return (
    <div className="gallery">
      <div className="gallery-main" {...(count > 1 ? swipe : {})}>
        {count > 0 ? (
          <button type="button" className="gallery-zoom" onClick={() => setZoom(true)} aria-label="كبّر الصورة">
            <ProductImage src={images[index]} alt={name} category={category} eager />
            <span className="zoom-hint" aria-hidden="true">
              <Icon name="zoom" size={18} />
            </span>
          </button>
        ) : (
          <ProductImage src={null} alt={name} category={category} />
        )}
        {count > 1 && (
          <>
            <button type="button" className="gallery-nav prev" onClick={prev} aria-label="الصورة السابقة">
              <Icon name="chevronRight" size={22} />
            </button>
            <button type="button" className="gallery-nav next" onClick={next} aria-label="الصورة التالية">
              <Icon name="chevronLeft" size={22} />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="gallery-thumbs" role="tablist" aria-label="اختار صورة">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`صورة ${i + 1}`}
              className={i === index ? 'thumb active' : 'thumb'}
              onClick={() => setIndex(i)}
            >
              <ProductImage src={src} alt="" category={category} />
            </button>
          ))}
        </div>
      )}
      {zoom && count > 0 && <Lightbox images={images} index={index} onIndex={setIndex} onClose={closeZoom} alt={name} />}
    </div>
  );
}

function ProductView({ product }: { product: Product }) {
  const { settings, zones } = useStore();
  const cart = useCart();
  const [option, setOption] = useState<string | null>(product.options.length === 1 ? product.options[0].value : null);
  const [optionError, setOptionError] = useState(false);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const category = CATEGORIES.find((c) => c.id === product.category)!;

  const available = inStock(product);
  const selected = product.options.find((o) => o.value === option) ?? null;
  const price = priceFor(product, selected);
  const showCompare =
    product.compare_at_price != null && product.compare_at_price > price && (!selected || selected.price == null);
  const inCart = cart.lines.filter((l) => l.productId === product.id).reduce((n, l) => n + l.quantity, 0);
  const maxQty = Math.max(1, Math.min(product.stock - inCart, 50));
  const minFee = minShippingFee(zones);
  const blocks = textBlocks(product.description);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 4000);
    return () => clearTimeout(t);
  }, [added]);

  const addToCart = () => {
    if (product.options.length > 0 && !option) {
      setOptionError(true);
      document.getElementById('option-group')?.focus();
      return;
    }
    cart.add(product, option, qty);
    setAdded(true);
    setQty(1);
  };

  const soldOutForCart = available && product.stock - inCart <= 0;

  return (
    <div className="container page">
      <Breadcrumbs
        items={[
          { to: '/', label: 'الرئيسية' },
          { to: `/c/${category.id}`, label: category.name },
          { label: product.name },
        ]}
      />
      <div className="product-layout">
        <Gallery images={product.images} name={product.name} category={product.category} />

        <div className="product-info">
          {product.badge && <span className="tag tag-inline">{product.badge}</span>}
          <h1 className="product-title">{product.name}</h1>
          <p className="product-price">
            <span className="price">{money(price)}</span>
            {showCompare && <s className="price-old">{money(product.compare_at_price)}</s>}
          </p>
          {product.short_description && <p className="product-lead">{product.short_description}</p>}

          {product.options.length > 0 && (
            <fieldset
              id="option-group"
              tabIndex={-1}
              className={optionError ? 'option-group has-error' : 'option-group'}
              aria-describedby={optionError ? 'option-error' : undefined}
            >
              <legend>
                {product.option_label || 'اختار'}
                {selected && <span className="option-current">: {selected.value}</span>}
              </legend>
              <div className="chips">
                {product.options.map((o) => (
                  <label key={o.value} className={o.value === option ? 'chip active' : 'chip'}>
                    <input
                      type="radio"
                      name="option"
                      value={o.value}
                      checked={o.value === option}
                      onChange={() => {
                        setOption(o.value);
                        setOptionError(false);
                      }}
                    />
                    <span>{o.value}</span>
                    {o.price != null && <small>{money(o.price)}</small>}
                  </label>
                ))}
              </div>
              {optionError && (
                <p id="option-error" className="field-error" role="alert">
                  اختار {product.option_label || 'الاختيار المناسب'} الأول.
                </p>
              )}
            </fieldset>
          )}

          <p className={available ? 'stock-line ok' : 'stock-line out'}>
            <span className="dot" aria-hidden="true" />
            {!available ? 'غير متاح حاليًا' : product.stock <= 3 ? `متاح — باقي ${product.stock} بس` : 'متاح'}
          </p>

          {available && !soldOutForCart && (
            <div className="buy-row">
              <QuantityStepper value={Math.min(qty, maxQty)} max={maxQty} onChange={setQty} />
              <button type="button" className="btn btn-dark btn-lg buy-btn" onClick={addToCart}>
                <Icon name="bag" size={20} /> أضف إلى السلة
              </button>
            </div>
          )}
          {soldOutForCart && <p className="note">كل الكمية المتاحة موجودة في سلتك بالفعل.</p>}

          <div className="added-toast" role="status" aria-live="polite">
            {added && (
              <>
                <Icon name="check" size={18} /> اتضاف للسلة.
                <Link to="/cart">عرض السلة</Link>
              </>
            )}
          </div>

          <p className="note shipping-hint">
            <Icon name="truck" size={18} />
            {minFee != null
              ? `الشحن يبدأ من ${money(minFee)} حسب المحافظة، والمبلغ النهائي بيظهر قبل تأكيد الطلب.`
              : 'مصاريف الشحن بتتحدد حسب المحافظة قبل تأكيد الطلب.'}
          </p>
        </div>
      </div>

      {(product.specs.length > 0 || blocks.length > 0 || (product.category === 'rings' && settings.ring_size_guide)) && (
        <section className="product-details" aria-labelledby="details-title">
          <h2 id="details-title" className="section-title">
            تفاصيل المنتج
          </h2>
          {product.specs.length > 0 && (
            <dl className="spec-table">
              {product.specs.map((s, i) => (
                <div key={i} className="spec-row">
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
              {product.options.length > 1 && (
                <div className="spec-row">
                  <dt>{product.option_label || 'الاختيارات'} المتاحة</dt>
                  <dd>{product.options.map((o) => o.value).join('، ')}</dd>
                </div>
              )}
            </dl>
          )}
          {blocks.length > 0 && (
            <div className="prose">
              {blocks.map((b, i) =>
                b.type === 'p' ? (
                  <p key={i}>{b.text}</p>
                ) : (
                  <ul key={i}>
                    {b.items.map((it, j) => (
                      <li key={j}>{it}</li>
                    ))}
                  </ul>
                ),
              )}
            </div>
          )}
          {product.category === 'rings' && settings.ring_size_guide && (
            <details className="size-guide">
              <summary>طريقة اختيار المقاس</summary>
              <div className="prose">
                {textBlocks(settings.ring_size_guide).map((b, i) =>
                  b.type === 'p' ? (
                    <p key={i}>{b.text}</p>
                  ) : (
                    <ul key={i}>
                      {b.items.map((it, j) => (
                        <li key={j}>{it}</li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            </details>
          )}
        </section>
      )}
    </div>
  );
}

export default function ProductPage() {
  const { id = '' } = useParams();
  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setError(false);
    setProduct(undefined);
    fetchProduct(id)
      .then((p) => {
        setProduct(p && p.is_visible ? p : null);
        setTitle(p?.name);
      })
      .catch(() => setError(true));
  }, [id]);

  useEffect(load, [load]);

  if (error)
    return (
      <div className="container page">
        <ErrorState onRetry={load} />
      </div>
    );
  if (product === undefined)
    return (
      <div className="container page">
        <Spinner />
      </div>
    );
  if (product === null) return <NotFound title="المنتج ده مش موجود" />;
  return <ProductView key={product.id} product={product} />;
}
