import React, { useId } from 'react';

/**
 * Logo nhận diện thương hiệu LLA Enterprise (SVG Vector sắc nét, không vỡ hình ở mọi kích thước).
 * Biểu trưng hình học kết hợp chữ L + mũi nhọn A vươn lên tượng trưng cho Con người & Tăng trưởng.
 */
export const BrandLogo = ({ size = 38, style = {} }) => {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `lla-bg-${uid}`;
  const accentGradId = `lla-accent-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="LLA Logo"
      style={{
        display: 'block',
        flexShrink: 0,
        filter: 'drop-shadow(0 4px 10px rgba(37, 99, 235, 0.28))',
        ...style
      }}
    >
      <defs>
        <linearGradient id={bgGradId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="52%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id={accentGradId} x1="18" y1="10" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>

      {/* Nền bo góc hiện đại + viền ánh sáng nhẹ */}
      <rect width="40" height="40" rx="10" fill={`url(#${bgGradId})`} />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="9.25" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />

      {/* Nét chữ L hình học vững chãi */}
      <path
        d="M9.5 11.2C9.5 10.5373 10.0373 10 10.7 10H13.6C14.2627 10 14.8 10.5373 14.8 11.2V24.6H21.2C21.8627 24.6 22.4 25.1373 22.4 25.8V28.3C22.4 28.9627 21.8627 29.5 21.2 29.5H10.7C10.0373 29.5 9.5 28.9627 9.5 28.3V11.2Z"
        fill="#FFFFFF"
      />

      {/* Nét đỉnh A vươn lên tượng trưng cho phát triển nhân sự */}
      <path
        d="M24.4 10.6C24.65 10.15 25.12 9.9 25.63 9.9H27.17C27.68 9.9 28.15 10.15 28.4 10.6L32.1 28.1C32.26 28.86 31.68 29.5 30.9 29.5H28.05C27.46 29.5 26.95 29.08 26.83 28.5L25.4 20.6L22.55 24.1C22.25 24.46 21.8 24.6 21.35 24.6H19.4L24.4 10.6Z"
        fill={`url(#${accentGradId})`}
      />

      {/* Điểm nhấn sáng góc trên */}
      <circle cx="19.6" cy="13.2" r="2.1" fill="#38BDF8" />
    </svg>
  );
};
