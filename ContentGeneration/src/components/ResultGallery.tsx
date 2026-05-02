import type { GeneratedImage } from "../types/campaign";
import { ImageCard } from "./ImageCard";

interface ResultGalleryProps {
  images: GeneratedImage[];
}

export function ResultGallery({ images }: ResultGalleryProps) {
  return (
    <div className="grid">
      {images.map((img, index) => (
        <ImageCard key={`${img.angleId}-${img.format}-${img.usage}-${index}`} image={img} />
      ))}
    </div>
  );
}
