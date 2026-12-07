import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { onScrollProgress } from '../../scrollProgress'


// 0% -> TEXT_FADE_END: everything tagged .welcome-text-animate fades from
// opacity 1 to 0.
const TEXT_FADE_END = 0.15

// 0% -> SHRINK_START_POINT: #layer0c-intro holds at its natural scale
// (1, i.e. 100vh -- "the height of the viewfinder").
// SHRINK_START_POINT -> SHRINK_END_POINT: it scales down to SCALE_END and
// slides up to recenter on #window-cutout (index.css), so the two line up
// by the time scroll reaches SHRINK_END_POINT. SCALE_END is derived, not
// guessed: #window-cutout is 31vh tall, so scaling a 100vh box down to 0.31
// lands it at that same 31vh height.
const SCALE_START = 1
const SCALE_END = 0.6
const SHRINK_START_POINT = 0.6
const SHRINK_END_POINT = 1

// #layer0c-intro is centered via top:50%/left:50% + translate(-50%,-50%),
// so with no extra y its top edge sits at 0vh (viewport top) when scale is 1.
// #window-cutout's top sits at var(--window-top) = 8.5vh (index.css). As the
// box shrinks we want its top edge to track from 0vh up to WINDOW_TOP_VH, so
// the extra translateY has to counteract however much the yPercent/scale
// centering trick moves that top edge away from the viewport top.
const VIEWPORT_CENTER_VH = 50
const WINDOW_TOP_VH = -1

function shrinkProgressAt(scroll: number) {
  return gsap.utils.clamp(
    0,
    1,
    (scroll - SHRINK_START_POINT) / (SHRINK_END_POINT - SHRINK_START_POINT)
  )
}

function introYShiftAt(scale: number, t: number) {
  const targetTopVh = gsap.utils.interpolate(0, WINDOW_TOP_VH, t)
  // centerY = VIEWPORT_CENTER_VH + yShift; topEdge = centerY - (100 * scale) / 2
  return targetTopVh - VIEWPORT_CENTER_VH + (100 * scale) / 2
}

export default function StarsIntro() {
  const introRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const textEls = gsap.utils.toArray<HTMLElement>('.welcome-text-animate')
    const fadeOut = gsap.timeline({ paused: true }).to(textEls, { opacity: 0, ease: 'none' })

    // xPercent/yPercent replace the CSS translate(-50%,-50%) centering trick
    // -- once GSAP owns `scale` on this element it owns the whole transform,
    // so the centering has to be expressed as GSAP properties too or it gets
    // clobbered.
    gsap.set(introRef.current, { xPercent: -50, yPercent: -50 })

    const unsubscribe = onScrollProgress((progress) => {
      fadeOut.progress(gsap.utils.clamp(0, 1, progress / TEXT_FADE_END))
      const t = shrinkProgressAt(progress)
      if (introRef.current) {
        const scale = gsap.utils.interpolate(SCALE_START, SCALE_END, t)
        gsap.set(introRef.current, {
          scale,
          y: `${introYShiftAt(scale, t)}vh`,
        })
      }
    })

    return () => {
      unsubscribe()
      fadeOut.kill()
    }
  }, [])

  return (
    <>
      <style>{`
        #layer0-intro-frame {
          position: fixed; inset: 0; overflow: hidden; pointer-events: none;
          --office-arrived: round(down, clamp(0, calc((var(--scroll-progress, 0) - 0.76111) * 10000), 1), 1);
          z-index: calc(2 - var(--office-arrived));
          /* Mirrors #wall/#office's click-to-zoom (2-Computer.tsx, index.css) so StarsIntro
             zooms along with the rest of the scene on #layer2-screen click. Applied here on the
             frame rather than #layer0c-intro since GSAP (below) already owns that element's own
             transform -- default transform-origin (50% 50%) and no existing scale/translate
             here, but the click-zoom math (2-Computer.tsx) reads whatever's already there
             generically, so it still works correctly (pivots on Q with Sscale=1, Ty=0). */
          transform: translate(var(--click-dx, 0px), var(--click-dy, 0px)) scale(var(--click-scale, 1));
        }
        #layer0c-intro { position: absolute; top: 50%; left: 50%; height: 100vh; }

        #layer0d-welcome { width: 15vw; min-width: 200px; margin-top: 5vh; }
        
        #layer0d-all-in-one { min-width: 400px; width: 40vw; }
        #layer0d-arrow {height: 25px;}

        #logo-container { position: relative; z-index: 1; width: 100%; --container-t: clamp(0, calc((var(--scroll-progress, 0) - 0.89556) / 0.01667), 1); min-height: calc(40vh + 15vh * var(--container-t)); }

        #logo-container::before { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: url('/objects/neon-bg2.svg'); background-size: contain; background-position: center -1.5vh; background-repeat: no-repeat; opacity: clamp(0, calc((var(--scroll-progress, 0) - 0.89556) / 0.01667), 1); }
        #logo-sign { position: relative; z-index: 5; width: 40%; max-width: 480px; padding: 2.5vh; aspect-ratio: 670.23 / 405.72; --sign-t: clamp(0, calc((var(--scroll-progress, 0) - 0.89556) / 0.01667), 1); transform: translateY(calc(-8.75vh * var(--sign-t))) scale(calc(1 - 0.15 * var(--sign-t))); }
        #logo-sign::before { content: ''; position: absolute; inset: 0; background-image: url('/DesignElixir-Lettermark.svg'); background-size: contain; background-position: center; background-repeat: no-repeat; background-origin: content-box; opacity: calc(1 - var(--sign-t)); }
        #logo-sign img { inset: 0; z-index: 12; width: 90%; margin-top: 2%; padding: 4%; opacity: clamp(0, calc(var(--sign-t) * 1000), 1); }
            


      `}</style>
      <div id="layer0-intro-frame">
        <div id="layer0c-intro" ref={introRef} className="flex-center-center flex-column full-width">
            <img id="layer0d-welcome" className="welcome-text-animate vibrate-1" src="/scene/text/welcome.svg"></img>
            {/* Logo */}
            <div id="logo-container" className="flex-center-center">
              <div id="logo-sign" className="flex-center-center">
                <img id="logo" src="/objects/DesignElixir-neon.svg" alt='Design Elixir Neon Logo'></img>
              </div>
            </div>
            <img className="welcome-text-animate vibrate-1" id="layer0d-all-in-one"  src="/scene/text/all-in-one.svg"></img>
            <div id="layer0d-scroll-indicator" className='flex-center-center flex-column'>
                <img id="layer0d-arrow" className="bounce" src="/objects/down-arrow.svg" alt="scroll down indicator arrow"></img>
                <p className="white-text welcome-text-animate">come on in, scroll a while</p>
            </div>
        </div>
        
      </div>
    </>
  )
}
