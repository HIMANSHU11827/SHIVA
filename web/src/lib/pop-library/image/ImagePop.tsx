import { useImageViewer } from "./useImageViewer";
import type { PopProps } from "../types";
import "./image.css";

export function ImagePop({ pop }: PopProps) {
  const { images, selected, select, current } = useImageViewer(pop.widgetData, pop.previewUrl, pop.previewUrl2);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--image">
      {current !== "" ? (
        <div className="shiva-pop__image-stage">
          <img key={current} className="shiva-pop__image-main" src={current} alt={pop.title || "Image preview"} />
        </div>
      ) : (
        <div className="shiva-pop__image-empty">No images</div>
      )}
      {images.length > 1 ? (
        <div className="shiva-pop__image-grid">
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              className="shiva-pop__image-thumb"
              aria-label={`View image ${i + 1}`}
              aria-current={i === selected}
              onClick={() => select(i)}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
