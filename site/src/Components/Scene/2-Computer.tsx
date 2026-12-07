import { useEffect, useState } from "react";

// #layer2-screen grows to this fraction of the viewport's width when zoomed in, not the full
// 100% -- leaves a small margin around it.
const ZOOM_TARGET_WIDTH_RATIO = 0.8;

// Keys that would otherwise scroll the page while zoomed in.
const SCROLL_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar',
]);

function preventScroll(e: Event) {
    e.preventDefault();
}

function preventScrollKey(e: KeyboardEvent) {
    if (SCROLL_KEYS.has(e.key)) e.preventDefault();
}

export default function Computer(){
    const [zoomedIn, setZoomedIn] = useState(false);

    // Blocks the actual scroll gesture (wheel/touch/keys) while zoomed in, rather than relying
    // on CSS alone -- drei's ScrollControls reads raw wheel/touch deltas to drive its virtual
    // scroll offset, so an overflow:hidden toggle on its container isn't reliable on its own.
    useEffect(() => {
        if (!zoomedIn) return;

        window.addEventListener('wheel', preventScroll, { passive: false });
        window.addEventListener('touchmove', preventScroll, { passive: false });
        window.addEventListener('keydown', preventScrollKey);

        return () => {
            window.removeEventListener('wheel', preventScroll);
            window.removeEventListener('touchmove', preventScroll);
            window.removeEventListener('keydown', preventScrollKey);
        };
    }, [zoomedIn]);

    function handleScreenClick(e: React.MouseEvent<HTMLDivElement>){
        // #wall and #office share the identical scroll-driven translateY/scale formula and
        // transform-origin (index.css), so the same click-zoom translate/scale solved below
        // applies to both -- zooming the whole scene together, not just #office. The math is
        // read generically off each element's own current transform/transform-origin, so it
        // also works for #layer0-intro-frame (0-StarsIntro.tsx), which has no scroll-zoom of
        // its own (Sscale=1, Ty=0, default origin).
        const targets = [
            document.getElementById('wall'),
            document.getElementById('office'),
            document.getElementById('layer0-intro-frame'),
        ].filter((el): el is HTMLElement => el !== null);
        if (targets.length === 0) return;

        targets.forEach((el) => { el.style.transition = 'transform 0.6s ease'; });

        if (zoomedIn) {
            targets.forEach((el) => {
                el.style.setProperty('--click-scale', '1');
                el.style.setProperty('--click-dx', '0px');
                el.style.setProperty('--click-dy', '0px');
            });
            setZoomedIn(false);
            return;
        }

        // Each target already carries its own scroll-driven translateY/scale pivoting on a
        // fixed 50%/24% transform-origin. Rather than wrap it in another element to give the
        // click-zoom its own origin, we solve for the extra translate/scale (appended to that
        // same transform list, see index.css) that lands on the desired visual result: scaling
        // the CURRENT rendered picture by `k` so the screen's current on-screen center point Q
        // ends up at the viewport's center C (not just growing in place around Q).
        //
        // For a point P, the existing scroll transform gives F(P) = Origin + Sscale*(P-Origin) + Ty.
        // We want G(P) = C + k*(F(P) - Q), i.e. Q maps to C after scaling everything by k.
        // Solving G(P) = Origin + Sscale*k*(P-Origin) + Sscale*V + Ty for the translate V
        // (applied before the extra scale(k) in the transform list) gives:
        //   V = [C - k*Q - (1 - k)*(Origin + Ty)] / Sscale
        const rect = e.currentTarget.getBoundingClientRect();
        const k = (window.innerWidth * ZOOM_TARGET_WIDTH_RATIO) / rect.width;
        const Qx = rect.left + rect.width / 2;
        const Qy = rect.top + rect.height / 2;
        const Cx = window.innerWidth / 2;
        const Cy = window.innerHeight / 2;

        targets.forEach((el) => {
            const cs = getComputedStyle(el);
            const [Ox, Oy] = cs.transformOrigin.split(' ').map(parseFloat);
            let Sscale = 1;
            let Ty = 0;
            const match = cs.transform.match(/matrix\(([^)]+)\)/);
            if (match) {
                const parts = match[1].split(',').map(parseFloat);
                Sscale = parts[0];
                Ty = parts[5];
            }

            const Vx = (Cx - k * Qx - (1 - k) * Ox) / Sscale;
            const Vy = (Cy - k * Qy - (1 - k) * (Oy + Ty)) / Sscale;

            el.style.setProperty('--click-scale', String(k));
            el.style.setProperty('--click-dx', `${Vx}px`);
            el.style.setProperty('--click-dy', `${Vy}px`);
        });
        setZoomedIn(true);
    }

    return(
        <div id="layer2-desk" className='flex-center-center'>
            <div id="layer2-computer" className="flex-start-center no-flex-grow" >
                <div id="layer2-screen" onClick={handleScreenClick} style={{cursor: 'pointer'}}>

                </div>
            </div>


        </div>
    )
}
