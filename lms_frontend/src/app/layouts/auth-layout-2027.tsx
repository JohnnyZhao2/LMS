import * as React from 'react';

import layerBackdrop from '@/assets/login-2027/layer_backdrop.webp';
import layerBranchesOnly from '@/assets/login-2027/layer_branches_only.webp';
import layerCloud from '@/assets/login-2027/layer_cloud.webp';
import layerCorniceTop from '@/assets/login-2027/layer_cornice_top.webp';
import layerFlowerA from '@/assets/login-2027/layer_flower_a.webp';
import layerFlowerB from '@/assets/login-2027/layer_flower_b.webp';
import layerFlowerC from '@/assets/login-2027/layer_flower_c.webp';
import layerFlowerD from '@/assets/login-2027/layer_flower_d.webp';
import layerLantern from '@/assets/login-2027/layer_lantern.webp';
import layerMagpie1 from '@/assets/login-2027/layer_magpie_1.webp';
import layerMagpie2 from '@/assets/login-2027/layer_magpie_2.webp';
import layerMagpie3 from '@/assets/login-2027/layer_magpie_3.webp';
import layerMedallion from '@/assets/login-2027/layer_medallion.webp';
import layerPendantFrame from '@/assets/login-2027/layer_pendant_frame.webp';
import { cn } from '@/lib/utils';

import './auth-layout-2027.css';

interface AuthLayout2027Props {
  children: React.ReactNode;
  title?: string;
  description?: string;
  className?: string;
}

type BurstPetal = {
  id: number;
  style: React.CSSProperties & Record<'--dx' | '--dy' | '--rot', string>;
  width: number;
  height: number;
};

const BLOSSOMS = [
  [layerFlowerA, '', '4.05%', '20.9%', '3.85%', '4.3s', '-0.4s'],
  [layerFlowerB, 'alt', '3.45%', '31.2%', '3.8%', '3.9s', '-1.7s'],
  [layerFlowerA, 'flip-x', '14.9%', '19.65%', '3.75%', '4.6s', '-2.9s'],
  [layerFlowerD, 'stem', '19.31%', '13.7%', '2.75%', '4.1s', '-0.9s', '12.8% 97.9%'],
  [layerFlowerB, 'alt', '12.4%', '35.25%', '3.65%', '4.7s', '-3.1s'],
  [layerFlowerC, 'stem', '40.66%', '16.96%', '3.25%', '4.4s', '-2.0s', '22.9% 98.0%'],
  [layerFlowerA, '', '42.75%', '18.95%', '3.85%', '4.0s', '-1.2s'],
  [layerFlowerB, 'alt flip-x', '54.35%', '20.95%', '3.35%', '3.8s', '-2.5s'],
  [layerFlowerD, 'stem', '56.93%', '13.39%', '2.7%', '4.5s', '-0.6s', '12.8% 97.9%'],
] as const;

const LANTERN_CLASSES = ['layer-lantern-left', 'layer-lantern-right'];

const MAGPIES = [
  { id: 'magpie-1', className: 'layer-magpie magpie-1', src: layerMagpie1 },
  { id: 'magpie-2', className: 'layer-magpie magpie-2', src: layerMagpie2 },
  { id: 'magpie-3', className: 'layer-magpie magpie-3', src: layerMagpie3 },
];

const PENDANTS = [
  { className: 'pendant-xue', char: '学', motto: '博观约取' },
  { className: 'pendant-lian', char: '练', motto: '精益求精' },
  { className: 'pendant-kao', char: '考', motto: '游刃有余' },
];

const FLOATING_PETALS: Array<[string, string, string, string, number, number]> = [
  ['5%', '28vh', '-2.2s', '12.5s', 15, 0],
  ['11%', '22vh', '-7.8s', '14.8s', 13, 1],
  ['16%', '32vh', '-4.5s', '13.6s', 16, 0],
  ['21%', '18vh', '-11.2s', '15.5s', 12, 1],
  ['27%', '34vh', '-1.1s', '14.0s', 14, 0],
  ['34%', '25vh', '-9.4s', '16.2s', 13, 1],
  ['41%', '20vh', '-5.8s', '13.2s', 15, 0],
  ['47%', '18vh', '-12.6s', '15.8s', 14, 1],
  ['52%', '16vh', '-3.4s', '14.4s', 16, 0],
  ['56%', '21vh', '-8.2s', '16.8s', 12, 1],
  ['13%', '26vh', '-13.5s', '17.2s', 11, 0],
  ['38%', '28vh', '-6.9s', '15.0s', 13, 1],
  ['49%', '22vh', '-0.6s', '13.8s', 15, 0],
  ['58%', '17vh', '-10.5s', '16.0s', 13, 1],
];

const SNOW_DOTS: Array<[string, string, string, number, number]> = [
  ['4%', '0s', '11.5s', 6, 0],
  ['14%', '3.4s', '13.5s', 5, 1],
  ['25%', '1.2s', '12.0s', 5.5, 0],
  ['37%', '5.8s', '14.5s', 4.8, 1],
  ['49%', '2.5s', '12.8s', 6.2, 0],
  ['60%', '7.2s', '14.0s', 4.5, 1],
  ['76%', '4.1s', '13.0s', 5, 0],
  ['91%', '1.6s', '12.2s', 5.2, 1],
  ['9%', '6.5s', '15.0s', 3.5, 1],
  ['19%', '0.7s', '14.2s', 3.2, 0],
  ['30%', '8.3s', '16.0s', 3.8, 1],
  ['42%', '3.1s', '15.5s', 3, 0],
  ['53%', '9.4s', '14.8s', 3.6, 1],
  ['66%', '2.0s', '16.5s', 3, 0],
  ['84%', '5.5s', '15.2s', 3.4, 1],
  ['96%', '8.8s', '14.0s', 3.2, 0],
  ['7%', '2.2s', '18.0s', 2.2, 1],
  ['17%', '7.6s', '19.5s', 2, 0],
  ['28%', '4.8s', '17.5s', 2.4, 1],
  ['35%', '10.2s', '20.0s', 2, 0],
  ['46%', '0.9s', '18.5s', 2.3, 1],
  ['57%', '6.0s', '19.0s', 2, 0],
  ['70%', '11.4s', '18.0s', 2.2, 1],
  ['88%', '3.7s', '19.2s', 2.4, 0],
];

const CORNER_CLASSES = ['corner-tl', 'corner-tr', 'corner-bl', 'corner-br'];

const PENDANT_SERIF_FONT = 'Songti SC, Noto Serif SC, STSong, SimSun, Georgia, serif';
const PENDANT_MOTTO_FONT = 'Songti SC, Noto Serif SC, PingFang SC, Microsoft YaHei, serif';

const BrandMark: React.FC<{ className: string; as?: 'div' | 'header' }> = ({
  className,
  as: Tag = 'div',
}) => (
  <Tag className={className} aria-label="LMS 丁未 学习平台">
    <div className="brand-mark-row">
      <span className="brand-lms-text">LMS</span>
      <span className="brand-seal-vertical" aria-label="丁未">
        <span>丁</span>
        <span>未</span>
      </span>
    </div>
    <span className="brand-sub-text">学习平台</span>
  </Tag>
);

/**
 * 认证页面布局组件 - 2027 丁未羊年分层动效场景
 */
export const AuthLayout2027: React.FC<AuthLayout2027Props> = ({
  children,
  title = '登录',
  description = '2027 丁未羊年 · 岁启新程',
  className,
}) => {
  const [burstPetals, setBurstPetals] = React.useState<BurstPetal[]>([]);
  const nextPetalIdRef = React.useRef(0);
  function burst(node: HTMLButtonElement, animClass: string, yFactor: number) {
    const inner = node.firstElementChild!;
    inner.classList.remove(animClass);
    void inner.getBoundingClientRect();
    inner.classList.add(animClass);

    const rect = node.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height * yFactor;
    const created: BurstPetal[] = Array.from({ length: 4 }, () => {
      const size = 9 + Math.random() * 6;
      nextPetalIdRef.current += 1;
      return {
        id: nextPetalIdRef.current,
        style: {
          left: `${ox + (Math.random() - 0.5) * 26}px`,
          top: `${oy + (Math.random() - 0.5) * 16}px`,
          '--dx': `${((Math.random() - 0.3) * 85).toFixed(1)}px`,
          '--dy': `${(70 + Math.random() * 95).toFixed(1)}px`,
          '--rot': `${((Math.random() > 0.5 ? 1 : -1) * (120 + Math.random() * 140)).toFixed(0)}deg`,
        },
        width: Number(size.toFixed(1)),
        height: Number((size * 0.78).toFixed(1)),
      };
    });

    setBurstPetals((prev) => [...prev, ...created]);
  }

  return (
    <main className="auth-login-2027 scene-root scene-layout">
      <img src={layerBackdrop} alt="" className="scene-backdrop" aria-hidden="true" />

      <div className="composed-stage">
        <img src={layerCorniceTop} alt="" className="layer-cornice-top" aria-hidden="true" />

        <img src={layerCloud} alt="" className="layer-cloud" aria-hidden="true" />

        <div className="branch-rig">
          {LANTERN_CLASSES.map((lanternClass) => (
            <div
              key={lanternClass}
              className={cn('layer-lantern-wrap', lanternClass)}
              aria-hidden="true"
            >
              <span className="lantern-halo" />
              <img src={layerLantern} alt="" className="layer-lantern-img" />
              <span className="lantern-core-glow" />
            </div>
          ))}

          <img src={layerBranchesOnly} alt="" className="layer-branches" aria-hidden="true" />

          {BLOSSOMS.map(
            ([
              src,
              variant,
              left,
              top,
              width,
              animationDuration,
              animationDelay,
              transformOrigin,
            ]) => (
              <button
                key={left}
                className={cn('layer-blossom', variant)}
                style={{ left, top, width, transformOrigin, animationDuration, animationDelay }}
                type="button"
                aria-label="梅花"
                title="轻触拂花"
                onClick={(event) => burst(event.currentTarget, 'is-fluttering', 0.55)}
              >
                <span className="layer-blossom-inner" style={{ transformOrigin }}>
                  <img src={src} alt="" className="layer-blossom-img" />
                </span>
              </button>
            ),
          )}

          {MAGPIES.map((magpie) => (
            <button
              key={magpie.id}
              className={magpie.className}
              type="button"
              aria-label="喜鹊 · 喜上眉梢"
              title="点我试试 · 喜上眉梢"
              onClick={(event) => burst(event.currentTarget, 'is-hopping', 0.7)}
            >
              <span className="layer-magpie-inner">
                <img src={magpie.src} alt="" className="layer-magpie-img" />
              </span>
            </button>
          ))}
        </div>

        <div className="layer-medallion-wrap" aria-hidden="true">
          <img src={layerMedallion} alt="2027 丁未羊年剪纸圆环" className="layer-medallion-img" />
        </div>

        {PENDANTS.map((pendant) => (
          <div
            key={pendant.char}
            className={cn('layer-pendant', pendant.className)}
            title={`${pendant.char} · ${pendant.motto}`}
          >
            <img src={layerPendantFrame} alt="" className="pendant-frame-img" />
            <svg
              className="pendant-text-svg"
              viewBox="0 0 1000 1000"
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
            >
              <text
                x="499"
                y="425"
                textAnchor="middle"
                fill="#8C1619"
                fontFamily={PENDANT_SERIF_FONT}
                fontSize="132"
                fontWeight="700"
              >
                {pendant.char}
              </text>
              <text
                x="500"
                y="633"
                textAnchor="middle"
                fill="#5A251B"
                fontFamily={PENDANT_MOTTO_FONT}
                fontSize="34"
                fontWeight="700"
                letterSpacing="2"
              >
                {pendant.motto}
              </text>
            </svg>
          </div>
        ))}

        <BrandMark className="desktop-brand-mark" />
      </div>

      <div className="scene-mobile-scrim" />

      <div className="petal-layer" aria-hidden="true">
        <svg width={0} height={0} className="absolute" aria-hidden="true">
          <defs>
            <radialGradient id="login-petal-grad" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFF5F7" />
              <stop offset="60%" stopColor="#F8BFD0" />
              <stop offset="100%" stopColor="#E4849D" />
            </radialGradient>
          </defs>
        </svg>
        {FLOATING_PETALS.map(([left, top, delay, duration, size, alt], idx) => (
          <span
            key={idx}
            className={alt ? 'svg-petal alt' : 'svg-petal'}
            style={{
              left,
              top,
              width: `${size}px`,
              height: `${size}px`,
              animationDelay: delay,
              animationDuration: duration,
            }}
          >
            <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
              <path
                d="M12 2C16.8 3.2 20.5 7.8 19.6 13.4 18.8 18.2 14.8 21.4 11.4 22 8.2 21.2 4.6 17.6 4.4 12.6 4.2 7.4 7.8 3.2 12 2Z"
                fill="url(#login-petal-grad)"
                stroke="#E07C95"
                strokeWidth="0.6"
              />
            </svg>
          </span>
        ))}
      </div>

      <div className="snow-layer" aria-hidden="true">
        {SNOW_DOTS.map(([left, delay, duration, size, gentle], idx) => (
          <span
            key={idx}
            className="snow-dot"
            style={{
              left,
              width: `${size}px`,
              height: `${size}px`,
              animationName: gentle ? 'snowFallGentle' : 'snowFall',
              animationDelay: delay,
              animationDuration: duration,
              filter: size >= 5 ? 'blur(0.4px)' : 'none',
            }}
          />
        ))}
      </div>

      {burstPetals.map((petal) => (
        <span
          key={petal.id}
          className="burst-petal"
          style={petal.style}
          aria-hidden="true"
          onAnimationEnd={() => setBurstPetals((prev) => prev.filter((item) => item !== petal))}
        >
          <svg width={petal.width} height={petal.height} viewBox="0 0 20 16" fill="none">
            <path
              d="M10 1C14.5 1 19 4.2 19 8.4 19 12.2 14.8 15 10 15 5.2 15 1 12.2 1 8.4 1 4.2 5.5 1 10 1Z"
              fill="rgba(255,214,218,0.88)"
            />
          </svg>
        </span>
      ))}

      <BrandMark className="brand-mark" as="header" />

      <section
        aria-label="用户登录"
        className="login-card login-card-shell login-card-enter relative z-10 px-7 sm:px-8 pt-7 pb-6 rounded-[2px]"
      >
        <div className="card-frame-outer" aria-hidden="true" />
        <div className="card-frame-inner" aria-hidden="true" />
        {CORNER_CLASSES.map((cornerClass) => (
          <svg
            key={cornerClass}
            className={cn('corner-ornament', cornerClass)}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path d="M0.5 24V0.5H24" stroke="currentColor" strokeWidth="1" />
            <path d="M4.5 4.5H8.5V8.5H4.5Z" stroke="currentColor" strokeWidth="1" />
            <path
              d="M24 4.5H12.5V12.5H4.5V24M16.5 4.5V8.5H12.5M4.5 16.5H8.5V12.5"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.72"
            />
          </svg>
        ))}

        <div className="card-scroll-body">
          <div className="text-center mb-6">
            {title && (
              <h1 className="font-serif-cn text-[30px] font-bold tracking-[0.18em] text-[#8C1619] leading-tight pl-[0.18em]">
                {title}
              </h1>
            )}
            {description && (
              <p className="mt-2 text-[13px] tracking-[0.14em] text-[#A68046] font-medium">
                {description}
              </p>
            )}
          </div>

          <div className={cn('w-full', className)}>{children}</div>

          <div className="mt-7 flex justify-center">
            <div className="seal-stamp" aria-label="岁启新程">
              <span>岁</span>
              <span>启</span>
              <span>新</span>
              <span>程</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
