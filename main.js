const video = document.querySelector('.reel video');
const toggle = document.querySelector('.toggle');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let pausedByUser = calm;

const sync = () => {
    toggle.parentElement.classList.toggle('playing', !video.paused);
    toggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
};

video.addEventListener('play', sync);
video.addEventListener('pause', sync);

toggle.addEventListener('click', () => {
    pausedByUser = !video.paused;
    if (pausedByUser) video.pause();
    else video.play();
});

// Only download and play the reel while it is on screen.
new IntersectionObserver(
    ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (!pausedByUser) video.play().catch(() => {});
    },
    { threshold: 0.35 }
).observe(video);

const strip = document.querySelector('.strip');

document.querySelectorAll('.arrows button').forEach((button) => {
    button.addEventListener('click', () => {
        const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
        strip.scrollBy({ left: step * Number(button.dataset.dir), behavior: calm ? 'auto' : 'smooth' });
    });
});
