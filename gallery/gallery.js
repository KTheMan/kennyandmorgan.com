(function () {
    'use strict';

    let photos = (window.KM_GALLERY_PHOTOS || []).slice().sort((a, b) => a.sequence - b.sequence);
    // Apply favorites filter when KM_GALLERY_FAVORITES is set (embedded #gallery only)
    const favSequences = window.KM_GALLERY_FAVORITES;
    if (Array.isArray(favSequences) && favSequences.length > 0) {
      photos = photos.filter(p => favSequences.includes(p.sequence));
    }
    const config = window.KM_GALLERY_CONFIG || {};
    const scriptUrl = (document.currentScript && document.currentScript.src)
        || new URL('gallery.js', document.baseURI).href;
    const thumbsBaseUrl = new URL('thumbs/', scriptUrl).href;
    const grid = document.getElementById('galleryGrid');
    const lightbox = document.getElementById('galleryLightbox');
    if (!grid || !lightbox || !photos.length) return;

    const image = document.getElementById('galleryLightboxImage');
    const caption = document.getElementById('galleryLightboxCaption');
    const counter = document.getElementById('galleryLightboxCounter');
    const download = document.getElementById('galleryDownload');
    const status = document.getElementById('galleryStatus');
    const closeButton = document.getElementById('galleryClose');
    const previousButton = document.getElementById('galleryPrevious');
    const nextButton = document.getElementById('galleryNext');
    const tiles = [];
    let activeIndex = -1;
    let returnFocus = null;
    let previousOverflow = '';
    let touchStartX = null;
    let resizeFrame = 0;

    function encodedName(photo) {
        return photo.name.split('/').map(encodeURIComponent).join('/');
    }

    function originalUrl(photo) {
        return `${config.originalBaseUrl.replace(/\/$/, '')}/${encodedName(photo)}`;
    }

    function previewUrl(photo) {
        return `${config.referencePreviewBaseUrl.replace(/\/$/, '')}/${photo.referenceId}.jpg`;
    }

    function makeTile(photo, index) {
        const item = document.createElement('div');
        item.className = 'photoGrid__item';
        item.setAttribute('role', 'listitem');
        item.dataset.sequence = String(photo.sequence);
        item.dataset.referenceId = String(photo.referenceId);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'gallery-tile';
        button.setAttribute('aria-label', `Open photograph ${photo.sequence} of ${photos.length}`);
        button.addEventListener('click', () => openLightbox(index));

        const img = document.createElement('img');
        img.className = 'gallery-tile-image';
        img.dataset.src = `${thumbsBaseUrl}${encodedName(photo)}`;
        img.alt = `Kenny and Morgan wedding photograph ${photo.sequence}`;
        img.width = photo.width;
        img.height = photo.height;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });

        button.appendChild(img);
        item.appendChild(button);
        grid.appendChild(item);
        tiles.push({ item, img, photo });
    }

    photos.forEach(makeTile);

    // Pic-Time/Symboll Masonry: variable-height tiles, shortest-column placement,
    // and large tiles placed over the shortest adjacent pair of columns.
    function calculateMasonry(containerWidth, columns, spacing) {
        const tileWidth = (containerWidth - spacing * (columns - 1)) / columns;
        const heights = new Array(columns).fill(0);

        function shortestColumn() {
            let selected = 0;
            for (let i = 1; i < columns; i += 1) {
                if (heights[i] < heights[selected]) selected = i;
            }
            return selected;
        }

        function shortestAdjacentPair() {
            let selected = 0;
            let shortest = heights[0] + heights[1];
            for (let i = 1; i < columns - 1; i += 1) {
                const sum = heights[i] + heights[i + 1];
                if (sum < shortest) {
                    shortest = sum;
                    selected = i;
                }
            }
            return selected;
        }

        tiles.forEach(({ item, photo }) => {
            const isLarge = photo.large && columns > 1;
            const column = isLarge ? shortestAdjacentPair() : shortestColumn();
            const width = isLarge ? tileWidth * 2 + spacing : tileWidth;
            const top = isLarge ? Math.max(heights[column], heights[column + 1]) : heights[column];
            const height = width * photo.height / photo.width;

            item.style.left = `${column * (tileWidth + spacing)}px`;
            item.style.top = `${top}px`;
            item.style.width = `${width}px`;
            item.style.height = `${height}px`;
            item.classList.toggle('is-large', isLarge);

            const bottom = top + height + spacing;
            heights[column] = bottom;
            if (isLarge) heights[column + 1] = bottom;
        });

        grid.style.height = `${Math.max(0, Math.max(...heights) - spacing)}px`;
    }

    function layout() {
        const width = grid.clientWidth;
        if (!width) return;
        const viewport = window.innerWidth;
        const mobile = viewport <= 767;
        const columns = mobile ? 2 : viewport <= 1199 ? 3 : 4;
        // gridDesktop 0 = NORMAL (14px); gridMobile 5 = THIN (6px).
        const spacing = viewport <= 1199 ? 6 : 14;
        calculateMasonry(width, columns, spacing);
        grid.dataset.columns = String(columns);
        grid.dataset.spacing = String(spacing);
    }

    function scheduleLayout() {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(layout);
    }

    function loadVisibleTiles() {
        if (!('IntersectionObserver' in window)) {
            tiles.forEach(({ img }) => { img.src = img.dataset.src; });
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const img = entry.target;
                img.src = img.dataset.src;
                observer.unobserve(img);
            });
        }, { rootMargin: '900px 0px' });
        tiles.forEach(({ img }) => observer.observe(img));
    }

    function preload(index) {
        const preloadImage = new Image();
        preloadImage.src = originalUrl(photos[index]);
    }

    function showPhoto(index) {
        activeIndex = (index + photos.length) % photos.length;
        const photo = photos[activeIndex];
        const source = originalUrl(photo);
        image.classList.remove('is-loaded');
        delete image.dataset.usedPreviewFallback;
        image.alt = `Kenny and Morgan wedding photograph ${photo.sequence}`;
        image.src = source;
        counter.textContent = `${photo.sequence} / ${photos.length}`;
        caption.textContent = `${photo.name} · ${photo.width} × ${photo.height} original JPEG`;
        download.href = source;
        download.download = photo.name;
        download.setAttribute('aria-label', `Download original ${photo.name}`);
        status.textContent = `Photograph ${photo.sequence} of ${photos.length}`;
        previousButton.disabled = photos.length < 2;
        nextButton.disabled = photos.length < 2;
        preload((activeIndex + 1) % photos.length);
    }

    function openLightbox(index) {
        returnFocus = document.activeElement;
        previousOverflow = document.body.style.overflow;
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        showPhoto(index);
        closeButton.focus();
    }

    function closeLightbox() {
        if (lightbox.hidden) return;
        lightbox.hidden = true;
        document.body.style.overflow = previousOverflow;
        image.removeAttribute('src');
        activeIndex = -1;
        if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    }

    function trapFocus(event) {
        const focusable = Array.from(lightbox.querySelectorAll('button:not(:disabled), a[href]'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    image.addEventListener('load', () => image.classList.add('is-loaded'));
    image.addEventListener('error', () => {
        if (activeIndex < 0) return;
        const photo = photos[activeIndex];
        if (!image.dataset.usedPreviewFallback && config.referencePreviewBaseUrl) {
            image.dataset.usedPreviewFallback = 'true';
            image.src = previewUrl(photo);
            caption.textContent = `${photo.name} · Original unavailable; showing a 1600px preview. Use Download original to retry.`;
        } else {
            caption.textContent = `${photo.name} · This photograph could not be loaded.`;
        }
    });
    closeButton.addEventListener('click', closeLightbox);
    previousButton.addEventListener('click', () => showPhoto(activeIndex - 1));
    nextButton.addEventListener('click', () => showPhoto(activeIndex + 1));
    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('touchstart', (event) => {
        touchStartX = event.changedTouches[0]?.clientX ?? null;
    }, { passive: true });
    lightbox.addEventListener('touchend', (event) => {
        if (touchStartX === null) return;
        const distance = (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
        touchStartX = null;
        if (Math.abs(distance) > 60) showPhoto(activeIndex + (distance < 0 ? 1 : -1));
    }, { passive: true });
    document.addEventListener('keydown', (event) => {
        if (lightbox.hidden) return;
        if (event.key === 'Escape') closeLightbox();
        else if (event.key === 'ArrowLeft') showPhoto(activeIndex - 1);
        else if (event.key === 'ArrowRight') showPhoto(activeIndex + 1);
        else if (event.key === 'Home') showPhoto(0);
        else if (event.key === 'End') showPhoto(photos.length - 1);
        else if (event.key === 'Tab') trapFocus(event);
        else return;
        event.preventDefault();
    });
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('km:navigation', scheduleLayout);
    if ('ResizeObserver' in window) new ResizeObserver(scheduleLayout).observe(grid);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleLayout(); });

    layout();
    loadVisibleTiles();
    window.KMGallery = Object.freeze({ layout, photos, originalUrl, closeLightbox });
}());
// Applied fix: let photos instead of const
