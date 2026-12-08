import { useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';

const slides = [
  { title: 'Jabalpur Explorer', label: 'Explorer', route: '/explore', image: '/media/gallery/explorer.webp',
    alt: 'The Jabalpur street and waterways map, with locality pins and an incident detail panel' },
  { title: 'Neighbourhood observations', label: 'Community', route: '/community', image: '/media/gallery/community.webp',
    alt: 'The AquaPulse community feed with observations and filters' },
  { title: 'Water analytics', label: 'Analytics', route: '/admin/analytics', image: '/media/gallery/analytics.webp',
    alt: 'Reporting trends, a daily-volume histogram and issue categories in AquaPulse analytics' },
];

export function ProductGallery() {
  const [active, setActive] = useState(0);
  const slide = slides[active];

  function move(direction: number) {
    setActive((index) => (index + direction + slides.length) % slides.length);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      move(1);
    }
  }

  return (
    <section
      className="product-gallery ap-frost-panel ap-depth-card ap-reveal"
      aria-labelledby="product-gallery-title"
    >
      <div className="product-gallery-copy">
        <p className="product-gallery-kicker">Inside AquaPulse</p>
        <h2 id="product-gallery-title">A closer look at the city’s water.</h2>
        <div
          className="product-gallery-tabs"
          role="group"
          aria-label="Select an AquaPulse view"
          onKeyDown={handleKeyDown}
        >
          {slides.map((item, i) => (
            <button
              key={item.label}
              type="button"
              className="ap-press"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <Link className="product-gallery-link" to={slide.route}>
          Open {slide.label.toLowerCase()} <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <div className="product-gallery-preview">
        <div
          className="product-stack"
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="AquaPulse product views. Use Left or Right arrow keys to switch."
          onKeyDown={handleKeyDown}
        >
          {slides.map((item, i) => {
            const depth = (i - active + slides.length) % slides.length;
            return (
              <figure
                key={item.label}
                className={`product-stack-card ap-frost-panel ap-depth-card depth-${depth}`}
                aria-hidden={i !== active}
                onClick={i !== active ? () => setActive(i) : undefined}
              >
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                  width="1100"
                  height="760"
                />
              </figure>
            );
          })}
        </div>
        <div className="product-gallery-controls">
          <p aria-live="polite">{slide.title}</p>
          <div>
            <button
              type="button"
              className="ap-press"
              onClick={() => move(-1)}
              aria-label="Previous product view"
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ap-press"
              onClick={() => move(1)}
              aria-label="Next product view"
            >
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

