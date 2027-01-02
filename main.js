// Load a failed image once more, so a dropped connection doesn't leave a broken picture.
const retry = (img) => {
    if (img.dataset.retried) return;
    img.dataset.retried = 'true';
    const src = img.getAttribute('src');
    setTimeout(() => (img.src = `${src}?retry`), 1000);
};

document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => retry(img));
    if (img.complete && img.getAttribute('src') && !img.naturalWidth && img.loading !== 'lazy') retry(img);
});

const video = document.querySelector('.reel video');
const toggle = document.querySelector('.toggle');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let pausedByUser = calm;

if (video) {
    const sync = () => {
        toggle.parentElement.classList.toggle('playing', !video.paused);
        toggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
    };

    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);

    const flip = () => {
        pausedByUser = !video.paused;
        if (pausedByUser) video.pause();
        else video.play();
    };

    const sound = document.querySelector('.sound');
    video.addEventListener('volumechange', () => {
        sound.parentElement.classList.toggle('loud', !video.muted);
        sound.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off');
    });
    sound.addEventListener('click', () => {
        video.muted = !video.muted;
        if (!video.muted && video.paused) flip();
    });

    toggle.addEventListener('click', flip);
    video.addEventListener('click', flip);

    let onScreen = false;
    const start = () => {
        if (onScreen && !pausedByUser) return video.play().catch(() => {});
    };

    // iPhones in Low Power Mode refuse autoplay until the visitor taps, so the first tap unlocks the reel.
    const unlock = (event) => {
        if (pausedByUser || !video.paused || event.target.closest('.reel .frame, a')) return;
        video.play().then(
            () => {
                if (!onScreen) video.pause();
                document.removeEventListener('click', unlock);
            },
            () => {}
        );
    };
    document.addEventListener('click', unlock);

    // Download the reel shortly before it scrolls into view, and play it only while it is on screen.
    const near = new IntersectionObserver(
        ([entry]) => {
            if (!entry.isIntersecting) return;
            video.preload = 'auto';
            near.disconnect();
        },
        { rootMargin: '800px 0px' }
    );
    near.observe(video);

    new IntersectionObserver(
        ([entry]) => {
            onScreen = entry.isIntersecting;
            if (onScreen) start();
            else {
                // Phones only let a muted video restart by itself, so sound resets once the reel is off screen.
                video.pause();
                video.muted = true;
            }
        },
        { threshold: 0.35 }
    ).observe(video);
}

// The header stays on screen and gets a solid background once the page scrolls.
const edge = document.createElement('div');
edge.style.cssText = 'position:absolute;top:0;height:8px;width:1px';
document.body.prepend(edge);
new IntersectionObserver(([entry]) => document.querySelector('.top').classList.toggle('stuck', !entry.isIntersecting)).observe(edge);

const goHome = document.querySelector('.go-home');
if (goHome) {
    new IntersectionObserver(([entry]) => goHome.classList.toggle('aside', entry.isIntersecting)).observe(document.querySelector('.foot-base'));
}

const strip = document.querySelector('.strip');

document.querySelectorAll('.arrows button').forEach((button) => {
    button.addEventListener('click', () => {
        const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
        strip.scrollBy({ left: step * Number(button.dataset.dir), behavior: calm ? 'auto' : 'smooth' });
    });
});

// Hand-inked borders: four separate pen strokes per panel, each with its own wobble, weight and overshoot.
const OUTSET = 8;

const randomFrom = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const smooth = (points) =>
    points
        .slice(1)
        .map((p, i) => {
            const [a, b, c] = [points[i - 1] ?? points[i], points[i], points[i + 2] ?? p];
            const handles = [b[0] + (p[0] - a[0]) / 6, b[1] + (p[1] - a[1]) / 6, p[0] - (c[0] - b[0]) / 6, p[1] - (c[1] - b[1]) / 6];
            return `C${[...handles, ...p].map((n) => n.toFixed(1)).join(' ')}`;
        })
        .join('');

// One stroke along the x axis. y = 0 is the panel edge and positive y points inside the panel.
const stroke = (length, random) => {
    const start = -2 - random() * 5;
    const end = length + 2 + random() * 5;
    const steps = Math.max(3, Math.round(length / 75));
    const top = [];
    const bottom = [];
    for (let i = 0; i <= steps; i++) {
        const tip = i === 0 || i === steps;
        const x = start + ((end - start) * (i + (tip ? 0 : (random() - 0.5) * 0.5))) / steps;
        const middle = -1 + random() * 3;
        const weight = tip ? 1.1 + random() : 2.1 + random() * 1.5;
        top.push([x, Math.min(middle - weight, -0.3)]);
        bottom.unshift([x, Math.max(middle + weight, 1)]);
    }
    return `M${top[0].join(' ')}${smooth(top)}L${bottom[0].join(' ')}${smooth(bottom)}Z`;
};

const inkFrame = (w, h, seed) => {
    const random = randomFrom(seed * 7919);
    const sides = [
        [w, `translate(0 0)`],
        [h, `translate(${w} 0) rotate(90)`],
        [w, `translate(${w} ${h}) rotate(180)`],
        [h, `translate(0 ${h}) rotate(-90)`]
    ];
    const paths = sides.map(([length, transform]) => `<path transform="${transform}" d="${stroke(length, random)}"/>`).join('');
    const [W, H] = [w + OUTSET * 2, h + OUTSET * 2];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-OUTSET} ${-OUTSET} ${W} ${H}" fill="#0a0a09">${paths}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

const panels = [...document.querySelectorAll('.panel, .frame')];
const resized = new ResizeObserver((entries) => {
    for (const { target } of entries) {
        target.style.setProperty('--frame', inkFrame(target.offsetWidth, target.offsetHeight, panels.indexOf(target) + 1));
    }
});
panels.forEach((panel) => resized.observe(panel, { box: 'border-box' }));
