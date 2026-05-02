import type { AdCopyItem, GeneratedImage } from "../types/campaign";
import "./InstagramPreview.css";

function toInstagramHandle(companyName: string): string {
  return companyName
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 28) || "votre.marque";
}

function ratioClass(format: GeneratedImage["format"]): string {
  switch (format) {
    case "1:1":
      return "ratio-1-1";
    case "4:5":
      return "ratio-4-5";
    case "9:16":
      return "ratio-9-16";
    case "16:9":
      return "ratio-16-9";
    default:
      return "ratio-1-1";
  }
}

function pickCaption(image: GeneratedImage, adCopy?: AdCopyItem[]): string {
  const fromAngle = adCopy?.find((c) => c.angleId === image.angleId);
  if (fromAngle?.caption) return fromAngle.caption;
  if (fromAngle?.punchyVersion) return fromAngle.punchyVersion;
  return [image.conceptTitle, image.conceptDescription].filter(Boolean).join(" — ");
}

function IconCamera() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 9h3l1.5-2h7L17 9h3a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2v-8a2 2 0 012-2z" />
      <circle cx="12" cy="14" r="3.5" />
    </svg>
  );
}

function IconPlane() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M22 2L11 13" />
      <path d="M22 2L15 22l-4-9-9-4L22 2z" />
    </svg>
  );
}

function IconHeart() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  );
}

function IconBubble() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M21 12a8 8 0 01-8 8H8l-5 3v-3H5a8 8 0 118-8z" />
    </svg>
  );
}

function IconShare() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
      <path d="M16 6l-4-4-4 4" />
      <path d="M12 2v13" />
    </svg>
  );
}

function IconBookmark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 4h12v16l-6-4-6 4V4z" />
    </svg>
  );
}

function IconHome() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1v-9.5z" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3-3" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function IconHeartNav() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 21s-7-4.35-7-9.5A4.5 4.5 0 0112 6a4.5 4.5 0 017 5.5C19 16.65 12 21 12 21z" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="8" r="4" />
      <path d="M6 20v-1a4 4 0 014-4h4a4 4 0 014 4v1" />
    </svg>
  );
}

interface InstagramPhonePostProps {
  image: GeneratedImage;
  username: string;
  caption: string;
}

function InstagramPhonePost({ image, username, caption }: InstagramPhonePostProps) {
  const ratio = ratioClass(image.format);

  return (
    <div className="ig-phone">
      <div className="ig-phone-inner">
        <div className="ig-top-bar">
          <IconCamera />
          <span className="ig-brand">Instagram</span>
          <IconPlane />
        </div>

        <div className="ig-post-head">
          <div className="ig-avatar" aria-hidden="true" />
          <span className="ig-user">{username}</span>
          <span className="ig-more" aria-hidden="true">
            ···
          </span>
        </div>

        <div className={`ig-media-wrap ${ratio}`}>
          {image.imageUrl ? (
            <img src={image.imageUrl} alt={image.conceptTitle} />
          ) : (
            <div className="ig-media-placeholder">Image non generee — voir prompt plus bas dans l’export Ads.</div>
          )}
        </div>

        <div className="ig-actions">
          <div className="ig-actions-left">
            <IconHeart />
            <IconBubble />
            <IconShare />
          </div>
          <div className="ig-dots" aria-hidden="true">
            <span className="ig-dot" />
            <span className="ig-dot" style={{ opacity: 0.35 }} />
            <span className="ig-dot" style={{ opacity: 0.2 }} />
          </div>
          <IconBookmark />
        </div>

        <div className="ig-likes">
          Aime par <strong>client_ideal</strong>, <strong>early_adopters</strong> et{" "}
          <strong>d’autres personnes</strong>
        </div>

        <div className="ig-caption-block">
          <span className="ig-user-inline">{username}</span>
          <span>{caption}</span>
          <div className="ig-concept-tag">
            {image.conceptTitle} · {image.format}
          </div>
        </div>

        <div className="ig-nav">
          <IconHome />
          <IconSearch />
          <IconPlus />
          <IconHeartNav />
          <IconProfile />
        </div>
      </div>
    </div>
  );
}

interface InstagramPreviewGridProps {
  images: GeneratedImage[];
  companyName: string;
  adCopy?: AdCopyItem[];
}

export function InstagramPreviewGrid({ images, companyName, adCopy }: InstagramPreviewGridProps) {
  const handle = toInstagramHandle(companyName);

  if (images.length === 0) {
    return <p className="muted">Aucun visuel Instagram genere pour cette campagne.</p>;
  }

  return (
    <div className="ig-preview-grid">
      {images.map((img, index) => (
        <InstagramPhonePost
          key={`${img.angleId}-${img.format}-${img.usage}-${index}`}
          image={img}
          username={handle}
          caption={pickCaption(img, adCopy)}
        />
      ))}
    </div>
  );
}
