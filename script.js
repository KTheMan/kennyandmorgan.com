// Navigation functionality
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await window.KMSiteConfig.load();
    } catch (error) {
        console.warn('Unable to load site config, continuing with defaults.', error);
    }

    initNavigation();
    initCountdown();
    initForms();
    initHeroCarousel();
    initFaqAccordions();

    await initAccessControl().catch(error => {
        console.error('Access control failed to initialize:', error);
    });
    await initRegistry().catch(error => {
        console.error('Unable to initialize registry:', error);
    });
    await initAccommodationsMap().catch(error => {
        console.error('Unable to load accommodations map:', error);
    });
    initAccommodationScrollHint();
    initAdminMenu();
});

let latestGuestLookupResults = [];
let activeGuestParty = null;
const guestResponseState = new Map();
let latestHmuGuestLookupResults = [];
let activeHmuGuest = null;
let latestRehearsalGuestLookupResults = [];
let activeRehearsalGuestParty = null;
const rehearsalGuestResponseState = new Map();
const ACCESS_LEVELS = {
    locked: 'locked',
    family: 'family',
    party: 'party',
    admin: 'admin'
};
const ACCESS_LEVEL_STORAGE_KEY = 'km_access_level';
const ACCESS_TOKEN_STORAGE_KEY = 'km_access_token';
let currentAccessLevel = ACCESS_LEVELS.locked;
let hasUnlockedOnce = false;
const ACCESS_ORDER = [ACCESS_LEVELS.locked, ACCESS_LEVELS.family, ACCESS_LEVELS.party, ACCESS_LEVELS.admin];
const DIETARY_RESTRICTIONS_OPTION = 'See Dietary Restrictions';
const DEFAULT_ADULT_MEALS = ['Gnocchi', 'Atlantic Salmon', 'Flank Steak', DIETARY_RESTRICTIONS_OPTION];
const LEGACY_MEAL_VALUE_MAP = {
    gnocchi: 'Gnocchi',
    salmon: 'Atlantic Salmon',
    steak: 'Flank Steak'
};
let currentAdultMealOptions = [...DEFAULT_ADULT_MEALS];
let currentChildMealLabel = "Child's Meal";
const REGISTRY_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const REGISTRY_ACTIVITY_COOLDOWN_MS = 90 * 1000;
const REGISTRY_VISIBILITY_COOLDOWN_MS = 60 * 1000;
const REGISTRY_VISIBILITY_THRESHOLD = 0.2;
const REGISTRY_ACTIVITY_EVENTS = ['scroll', 'pointerdown', 'touchstart', 'keydown'];
const SUPPORTED_IMAGE_EXTENSIONS = ['png', 'PNG'];
const KNOWN_IMAGE_PATHS = new Set([
    'images/KM-Carousel1.png',
    'images/KM-Carousel2.png',
    'images/KM-Carousel3.png',
    'images/KM-Carousel4.png',
    'images/alexis.png',
    'images/alyssa.png',
    'images/anthony.png',
    'images/cathy.png',
    'images/chayton.png',
    'images/gabe.png',
    'images/haley.png',
    'images/jen.png',
    'images/kelcie.png',
    'images/najah.png',
    'images/raquel.png',
    'images/roy.png',
    'images/ryan.png',
    'images/sam.png',
    'images/therese.png',
    'images/tim.png',
    'images/weston.png'
]);
const registryRefreshState = {
    initialized: false,
    sectionVisible: false,
    inFlight: null,
    lastRefreshAttemptAt: 0,
    intervalId: null,
    observer: null
};

const weddingPartyMembers = [
    {
        name: 'Najah Izquierdo',
        role: 'Maid of Honor',
        bio: "Morgan's best friend who knows every embarrassing story and still shows up early.",
        photo: 'images/najah.png'
    },
    {
        name: 'Cathy Williams',
        role: 'Mother of the Bride',
        bio: "Morgan's mom, whose love, support, and guidance have shaped everything about this day.",
        photo: 'images/cathy.png'
    },
    {
        name: 'Gabe Lapp',
        role: 'Bridesman & Officiant',
        bio: 'High school partner in crime and lifelong best friend honored with leading this special day.',
        photo: 'images/gabe.png'
    },
    {
        name: 'Alexis Miller',
        role: 'Bridesmaid',
        bio: "Morgan's older sister and resident hype queen. The glue that holds the crew together.",
        photo: 'images/alexis.png'
    },
    {
        name: 'Raquel Esquerra',
        role: 'Bridesmaid',
        bio: 'Met Morgan in high school and bonded over late-night study snacks and travel plans.',
        photo: 'images/raquel.png'
    },
    {
        name: 'Jen Miller',
        role: 'Bridesmaid',
        bio: 'Sister-in-law and supporter for all things wedding planning. She keeps everyone laughing and on time.',
        photo: 'images/jen.png'
    },
    {
        name: 'Alyssa Graham',
        role: 'Bridesmaid',
        bio: 'Work bestie turned every other type of bestie. She’s been there through it all.',
        photo: 'images/alyssa.png'
    },
    {
        name: 'Tim Miller',
        role: 'Bridesman',
        bio: "Morgan's older brother and steadfast supporter through every life chapter.",
        photo: 'images/tim.png'
    },
    {
        name: 'Haley Zimmer',
        role: 'Bridesmaid',
        bio: 'College roommate, meditation partner, and fearless toastmaster.',
        photo: 'images/haley.png'
    },
    {
        name: 'Chayton Whiskey',
        role: 'Best Man',
        bio: "Kenny's best friend since middle school, and all-around goofball who keeps the energy high.",
        photo: 'images/chayton.png'
    },
    {
        name: 'Therese Gordon',
        role: 'Mother of the Groom',
        bio: "Kenny's mom, whose warmth and kindness have always made everyone feel at home.",
        photo: 'images/therese.png'
    },
    {
        name: 'Sam Calderon',
        role: 'Groomsman',
        bio: 'D&D game master and Kenny’s partner in crime for all things nerdy and adventurous.',
        photo: 'images/sam.png'
    },
    {
        name: 'Roy Calderon',
        role: 'Groomsman',
        bio: "Kindred spirit to Sam and Kenny, always ready with a joke and a helping hand.",
        photo: 'images/roy.png'
    },
    {
        name: 'Weston Cargay',
        role: 'Groomsman',
        bio: "Cousin and adventure partner who’s always been there for the big moments and bonding over the small ones.",
        photo: 'images/weston.png'
    },
    {
        name: 'Anthony Sacci',
        role: 'Groomsman',
        bio: 'Kindergarten day one friend who has seen it all who can always be counted on for a good time.',
        photo: 'images/anthony.png'
    },
    {
        name: 'Kelcie Bettencourt',
        role: 'Groomswoman',
        bio: 'Middle school best friend who has been a constant source of support and laughter.',
        photo: 'images/kelcie.png'
    },
    {
        name: 'Ryan Gordon',
        role: 'Groomsman',
        bio: "Kenny's older brother who always brings the energy (and the electronics).",
        photo: 'images/ryan.png'
    }
];

function buildImageCandidates(source) {
    const normalizedSource = String(source || '').trim();
    if (!normalizedSource) {
        return [];
    }

    const baseSource = normalizedSource.replace(/\.[^./?#]+(?=[?#]|$)/, '');
    const candidates = Array.from(new Set([
        normalizedSource,
        ...SUPPORTED_IMAGE_EXTENSIONS.map(extension => `${baseSource}.${extension}`)
    ]));
    const knownCandidates = candidates.filter(candidate => KNOWN_IMAGE_PATHS.has(candidate));
    return knownCandidates.length ? knownCandidates : candidates;
}

function applyImageFallback(img, candidates) {
    if (!img || !Array.isArray(candidates) || !candidates.length) {
        return;
    }

    let candidateIndex = 1;
    const loadNext = () => {
        if (candidateIndex >= candidates.length) {
            img.removeEventListener('error', loadNext);
            return;
        }
        img.src = candidates[candidateIndex];
        candidateIndex += 1;
    };

    img.addEventListener('load', () => {
        img.removeEventListener('error', loadNext);
    }, { once: true });
    img.addEventListener('error', loadNext);

    const initialSource = img.getAttribute('src') || '';
    if (initialSource !== candidates[0]) {
        img.src = candidates[0];
    }
}

async function initAccessControl() {
    renderWeddingPartyMembers();
    const passwordInput = document.getElementById('accessPassword');
    const statusEl = document.getElementById('accessStatus');
    const form = document.getElementById('accessForm');

    const resumed = await resumeAccessSession();
    if (!resumed) {
        showOverlay();
        passwordInput?.focus();
        updateAccessVisibility();
    }

    form?.addEventListener('submit', async (event) => {
        event.preventDefault();
        await handleAccessUnlock(passwordInput, statusEl);
    });
}

async function handleAccessUnlock(passwordInput, statusEl) {
    const password = passwordInput?.value || '';
    const trimmed = password.trim();
    if (!trimmed) {
        if (statusEl) {
            statusEl.textContent = 'Please enter the password to continue.';
            statusEl.classList.add('is-error');
        }
        return;
    }

    if (statusEl) {
        statusEl.textContent = 'Unlocking...';
        statusEl.classList.remove('is-error');
    }

    try {
        const result = await authenticateAccessPassword(trimmed);
        persistAccessToken(result.token);
        applyAccessLevel(result.accessLevel);
        if (statusEl) {
            statusEl.textContent = '';
        }
    } catch (error) {
        console.error('Unable to unlock access:', error);
        if (statusEl) {
            statusEl.textContent = error.message || 'Incorrect password. Please try again.';
            statusEl.classList.add('is-error');
        }
        showOverlay();
    } finally {
        if (passwordInput) {
            passwordInput.value = '';
        }
    }
}

async function resumeAccessSession() {
    const token = getStoredAccessToken();
    if (!token) {
        return false;
    }
    try {
        const session = await fetchAccessSession(token);
        persistAccessToken(token);
        applyAccessLevel(session.accessLevel);
        return true;
    } catch (error) {
        console.warn('Stored access token is no longer valid:', error);
        clearStoredAccess();
        return false;
    }
}

async function authenticateAccessPassword(password) {
    return window.KMDataClient.loginAccess(password);
}

async function fetchAccessSession(token) {
    return window.KMDataClient.getAccessSession(token);
}


function getStoredAccessToken() {
    try {
        return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    } catch (error) {
        console.warn('Unable to read stored access token:', error);
        return null;
    }
}

function persistAccessToken(token) {
    if (!token) {
        clearStoredAccess();
        return;
    }
    try {
        localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
    } catch (error) {
        console.warn('Unable to persist access token:', error);
    }
}

function clearStoredAccess() {
    try {
        localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
        localStorage.removeItem(ACCESS_LEVEL_STORAGE_KEY);
    } catch (error) {
        console.warn('Unable to clear stored access data:', error);
    }
}

function applyAccessLevel(level) {
    const sanitized = normalizeAccessLevel(level);
    currentAccessLevel = sanitized;
    document.body.dataset.accessLevel = sanitized;
    try {
        localStorage.setItem(ACCESS_LEVEL_STORAGE_KEY, sanitized);
    } catch (error) {
        console.warn('Unable to persist access level:', error);
    }

    if (sanitized === ACCESS_LEVELS.locked) {
        showOverlay();
    } else {
        hideOverlay();
        if (!hasUnlockedOnce) {
            setInitialSection('home');
            hasUnlockedOnce = true;
        }
    }
    updateAccessVisibility();
}

function showOverlay() {
    document.body.classList.add('access-locked');
    document.getElementById('accessOverlay')?.removeAttribute('hidden');
}

function hideOverlay() {
    document.body.classList.remove('access-locked');
    document.getElementById('accessOverlay')?.setAttribute('hidden', 'hidden');
}

function updateAccessVisibility() {
    const nodes = document.querySelectorAll('[data-access-visible]');
    nodes.forEach(node => {
        const requiredLevel = normalizeAccessLevel(node.dataset.accessVisible);
        const allowed = hasAccess(requiredLevel);
        node.classList.toggle('is-access-granted', allowed);
        node.setAttribute('aria-hidden', String(!allowed));
        if (!allowed && node.classList.contains('page') && node.classList.contains('active')) {
            setInitialSection('home');
        }
    });
    setAdminMenuVisibility();
}

function normalizeAccessLevel(value) {
    const normalized = (value || '').toLowerCase();
    if (ACCESS_ORDER.includes(normalized)) {
        return normalized;
    }
    return ACCESS_LEVELS.locked;
}

function getAccessRank(level) {
    const normalized = normalizeAccessLevel(level);
    const index = ACCESS_ORDER.indexOf(normalized);
    return index === -1 ? 0 : index;
}

function hasAccess(requiredLevel) {
    if (!requiredLevel || requiredLevel === ACCESS_LEVELS.locked) {
        return getAccessRank(currentAccessLevel) >= 0;
    }
    return getAccessRank(currentAccessLevel) >= getAccessRank(requiredLevel);
}

function renderWeddingPartyMembers() {
    const grid = document.getElementById('weddingPartyGrid');
    if (!grid) {
        return;
    }

    grid.innerHTML = weddingPartyMembers.map(member => `
            <article class="party-card">
                <img src="${member.photo}" alt="${member.name}" loading="lazy">
                <h3 class="party-name">${member.name}</h3>
                <p class="party-role">${member.role}</p>
                <p class="party-bio">${member.bio}</p>
            </article>
        `).join('');
}

function initHeroCarousel() {
    const carousel = document.querySelector('.hero-carousel');
    if (!carousel) {
        return;
    }

    const slides = Array.from(carousel.querySelectorAll('.hero-carousel-image'));
    slides.forEach(slide => {
        const source = slide.getAttribute('src') || '';
        applyImageFallback(slide, buildImageCandidates(source));
    });

    if (slides.length <= 1) {
        return;
    }

    let activeIndex = slides.findIndex(slide => slide.classList.contains('is-active'));
    if (activeIndex === -1) {
        activeIndex = 0;
        slides[0].classList.add('is-active');
    }

    setInterval(() => {
        slides[activeIndex].classList.remove('is-active');
        activeIndex = (activeIndex + 1) % slides.length;
        slides[activeIndex].classList.add('is-active');
    }, 5000);
}

function initAdminMenu() {
    const container = document.querySelector('.admin-quick-menu');
    const toggle = document.getElementById('adminMenuToggle');
    const panel = document.getElementById('adminMenuPanel');
    if (!container || !toggle || !panel) {
        return;
    }

    const adminLinks = [
        { label: 'Admin Console', href: 'admin.html' },
        { label: 'Seating Chart', href: 'seating-chart/' },
        { label: 'Registry API Docs', href: 'API_README.md', external: true },
        { label: 'Deployment Notes', href: 'DEPLOYMENT.md', external: true }
    ];

    panel.innerHTML = adminLinks.map(link => {
        const attrs = link.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a class="admin-menu-link" role="menuitem" href="${link.href}"${attrs}>${link.label}</a>`;
    }).join('');
    panel.setAttribute('aria-hidden', 'true');

    const closeMenu = () => {
        container.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        panel.setAttribute('aria-hidden', 'true');
    };

    const openMenu = () => {
        container.classList.add('is-open');
        toggle.setAttribute('aria-expanded', 'true');
        panel.setAttribute('aria-hidden', 'false');
    };

    toggle.addEventListener('click', () => {
        if (container.classList.contains('is-open')) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    document.addEventListener('click', (event) => {
        if (!container.classList.contains('is-open')) {
            return;
        }
        if (!container.contains(event.target)) {
            closeMenu();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && container.classList.contains('is-open')) {
            closeMenu();
            toggle.focus();
        }
    });

    setAdminMenuVisibility();
}

function setAdminMenuVisibility() {
    const container = document.querySelector('.admin-quick-menu');
    const toggle = document.getElementById('adminMenuToggle');
    const panel = document.getElementById('adminMenuPanel');
    if (!container) {
        return;
    }
    const allowed = hasAccess(ACCESS_LEVELS.admin);
    container.classList.toggle('is-accessible', allowed);
    if (!allowed) {
        container.classList.remove('is-open');
        toggle?.setAttribute('aria-expanded', 'false');
        panel?.setAttribute('aria-hidden', 'true');
    }
}

// Navigation
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');

    const navigate = (link, event) => {
        const href = link.getAttribute('href') || '';
        if (!href.startsWith('#')) {
            // External or page link — let browser handle normally
            return;
        }
        event?.preventDefault();
        const targetId = href.substring(1);
        if (!targetId) {
            return;
        }

        // Update active nav link
        navLinks.forEach(l => l.classList.remove('active'));
        document.querySelectorAll('.nav-link[href="#' + targetId + '"]').forEach(l => l.classList.add('active'));

        // Show target page
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(targetId)?.classList.add('active');

        window.dispatchEvent(new CustomEvent('km:navigation', { detail: { targetId } }));

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Handle navigation clicks
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.closest('.access-conditional') && !link.closest('.access-conditional').classList.contains('is-access-granted')) {
                return;
            }
            navigate(link, e);
        });
    });
}

function setInitialSection(sectionId) {
    const target = document.querySelector(`.nav-link[href="#${sectionId}"]`);
    if (target) {
        target.click();
    }
}

// Countdown Timer
function initCountdown() {
    const weddingDate = new Date('2026-09-12T15:00:00').getTime();
    
    function updateCountdown() {
        const now = new Date().getTime();
        const distance = weddingDate - now;
        
        if (distance < 0) {
            document.getElementById('countdown').innerHTML = '<h2>We\'re Married!</h2>';
            return;
        }
        
        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);
        
        document.getElementById('days').textContent = days;
        document.getElementById('hours').textContent = hours;
        document.getElementById('minutes').textContent = minutes;
        document.getElementById('seconds').textContent = seconds;
    }
    
    updateCountdown();
    setInterval(updateCountdown, 1000);
}

// Form Handling
function initForms() {
    // Address Form
    const addressForm = document.getElementById('addressForm');
    addressForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleAddressSubmit(e.target);
    });

    // RSVP Form
    const rsvpForm = document.getElementById('rsvpForm');
    rsvpForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleRSVPSubmit(e.target);
    });

    // Hair & Makeup Form
    const hmuForm = document.getElementById('hmuForm');
    if (hmuForm) {
        hmuForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;
            const payload = {
                guestId: form.hmuGuestId?.value ? Number(form.hmuGuestId.value) : null,
                fullName: activeHmuGuest?.fullName || form.hmuName.value.trim(),
                email: activeHmuGuest?.email || '',
                wantsHair: form.hmuHair.checked,
                wantsMakeup: form.hmuMakeup.checked,
                wantsOptOut: form.hmuOptOut.checked
            };
            if (!payload.guestId) {
                showMessage('hmuMessage', 'Please use Find Me and choose your name before submitting.', 'error');
                return;
            }
            if (!payload.wantsHair && !payload.wantsMakeup && !payload.wantsOptOut) {
                showMessage('hmuMessage', 'Please select Hair, Makeup, or Opt-out before submitting.', 'error');
                return;
            }
            try {
                await window.KMDataClient.submitHmu(payload);
                showMessage('hmuMessage', 'Thanks! Your preference has been submitted.', 'success');
                form.reset();
                resetHmuGuestLookupSelection();
                document.getElementById('hmuGuestLookupResults').innerHTML = '';
                document.getElementById('hmuGuestLookupMessage').textContent = '';
            } catch (error) {
                showMessage('hmuMessage', error.message || 'Unable to submit. Please try again.', 'error');
            }
        });
    }

    // Rehearsal Lunch RSVP Form
    const rehearsalLunchForm = document.getElementById('rehearsalLunchRsvpForm');
    if (rehearsalLunchForm) {
        rehearsalLunchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleRehearsalLunchSubmit(e.target);
        });
    }

    setupGuestLookup();
    setupHmuGuestLookup();
    setupRehearsalGuestLookup();
    loadRsvpMenuOptions();
}

function setupHmuGuestLookup() {
    const lookupButton = document.getElementById('hmuGuestLookupButton');
    const nameInput = document.getElementById('hmuName');
    const hiddenGuestInput = document.getElementById('hmuGuestId');
    const resultsContainer = document.getElementById('hmuGuestLookupResults');
    const messageElement = document.getElementById('hmuGuestLookupMessage');

    if (!lookupButton || !nameInput || !hiddenGuestInput || !resultsContainer || !messageElement) {
        return;
    }

    const setLookupState = (text, variant = 'info') => {
        messageElement.textContent = text;
        messageElement.className = `guest-lookup-message is-${variant}`;
    };

    const clearLookupResults = () => {
        latestHmuGuestLookupResults = [];
        resultsContainer.innerHTML = '';
        resetHmuGuestLookupSelection();
    };

    lookupButton.addEventListener('click', async () => {
        const query = nameInput.value.trim();
        clearLookupResults();

        if (!query) {
            setLookupState('Please enter your full name first.', 'error');
            return;
        }

        const nameParts = query.split(/\s+/).filter(Boolean);
        if (nameParts.length < 2) {
            setLookupState('Please enter your first and last name to continue.', 'error');
            return;
        }

        lookupButton.disabled = true;
        lookupButton.textContent = 'Searching...';
        setLookupState('Looking up eligible guests...', 'info');

        try {
            const data = await window.KMDataClient.searchGuestGroups(query, 5);
            const matchingGuests = (data?.results || [])
                .flatMap(group => (group.guests || []).filter(guest => guest.isHmuEligible));

            if (!data?.success || !matchingGuests.length) {
                setLookupState('We could not find an eligible HMU guest with that name. Please check spelling or contact us.', 'error');
                return;
            }

            latestHmuGuestLookupResults = matchingGuests;
            renderHmuGuestLookupResults(resultsContainer, matchingGuests);
            setLookupState('Select your name below to continue.', 'success');
        } catch (error) {
            console.error('HMU guest lookup failed:', error);
            setLookupState('Something went wrong while searching. Please try again or contact us.', 'error');
        } finally {
            lookupButton.disabled = false;
            lookupButton.textContent = 'Find Me';
        }
    });

    resultsContainer.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-select-hmu-guest]');
        if (!trigger) {
            return;
        }

        const guestId = Number(trigger.dataset.selectHmuGuest);
        const selectedGuest = latestHmuGuestLookupResults.find(guest => guest.id === guestId);
        if (!selectedGuest) {
            return;
        }

        setActiveHmuGuest(selectedGuest);
        setLookupState(`Loaded ${selectedGuest.fullName}.`, 'success');
    });
}

function renderHmuGuestLookupResults(container, guests) {
    container.innerHTML = guests.map(guest => `
        <article class="guest-result-card">
            <div class="guest-result-header">
                <div>
                    <p class="guest-result-label">Eligible guest</p>
                    <p class="guest-result-title">${escapeHtml(guest.fullName || '')}</p>
                </div>
                <button type="button" class="btn btn-secondary guest-result-select" data-select-hmu-guest="${guest.id}">Use This Name</button>
            </div>
        </article>
    `).join('');
}

function resetHmuGuestLookupSelection() {
    activeHmuGuest = null;
    const hiddenGuestInput = document.getElementById('hmuGuestId');
    if (hiddenGuestInput) {
        hiddenGuestInput.value = '';
    }
}

function setActiveHmuGuest(guest) {
    const hiddenGuestInput = document.getElementById('hmuGuestId');
    const nameInput = document.getElementById('hmuName');
    activeHmuGuest = guest || null;
    if (hiddenGuestInput) {
        hiddenGuestInput.value = guest?.id ? String(guest.id) : '';
    }
    if (nameInput && guest?.fullName) {
        nameInput.value = guest.fullName;
    }
}

async function loadRsvpMenuOptions() {
    try {
        const data = await window.KMDataClient.getMenuOptions();
        if (!data?.success) {
            return;
        }
        const adultMeals = Array.isArray(data.adultMeals)
            ? data.adultMeals.filter(item => typeof item === 'string' && item.trim() !== '').map(item => item.trim())
            : [];
        currentAdultMealOptions = adultMeals.length ? adultMeals : [...DEFAULT_ADULT_MEALS];
        if (!currentAdultMealOptions.includes(DIETARY_RESTRICTIONS_OPTION)) {
            currentAdultMealOptions = [...currentAdultMealOptions, DIETARY_RESTRICTIONS_OPTION];
        }
        currentChildMealLabel = (data.childMeal || '').toString().trim() || "Child's Meal";
        if (activeGuestParty) {
            renderGuestResponseSection();
        }
    } catch (error) {
        console.warn('Unable to load RSVP menu options, using defaults.', error);
    }
}

function setupGuestLookup() {
    const lookupButton = document.getElementById('guestLookupButton');
    const nameInput = document.getElementById('rsvpName');
    const hiddenGroupInput = document.getElementById('guestGroupId');
    const resultsContainer = document.getElementById('guestLookupResults');
    const messageElement = document.getElementById('guestLookupMessage');
    const guestResponseList = document.getElementById('guestResponseList');

    if (!lookupButton || !nameInput || !resultsContainer || !messageElement) {
        return;
    }

    const setLookupState = (text, variant = 'info') => {
        messageElement.textContent = text;
        messageElement.className = `guest-lookup-message is-${variant}`;
    };

    const resetResults = () => {
        latestGuestLookupResults = [];
        resultsContainer.innerHTML = '';
        if (hiddenGroupInput) {
            hiddenGroupInput.value = '';
        }
        resetGuestResponseSection();
    };

    lookupButton.addEventListener('click', async () => {
        const query = nameInput.value.trim();
        resetResults();

        if (!query) {
            setLookupState('Please enter your full name first.', 'error');
            return;
        }

        const nameParts = query.split(/\s+/).filter(Boolean);
        if (nameParts.length < 2) {
            setLookupState('Please enter your first and last name to continue.', 'error');
            return;
        }

        lookupButton.disabled = true;
        lookupButton.textContent = 'Searching...';
        setLookupState('Looking up your party...', 'info');

        try {
            const data = await window.KMDataClient.searchGuestGroups(query);

            if (!data.success || !Array.isArray(data.results) || !data.results.length) {
                setLookupState('We could not find a party with that name. Double-check the spelling or reach out to us.', 'error');
                return;
            }

            latestGuestLookupResults = data.results;
            renderGuestLookupResults(resultsContainer, data.results);
            setLookupState('Select your party below to auto-fill the RSVP.', 'success');
        } catch (error) {
            console.error('Guest lookup failed:', error);
            setLookupState('Something went wrong while searching. Please try again or contact us.', 'error');
        } finally {
            lookupButton.disabled = false;
            lookupButton.textContent = 'Find My Party';
        }
    });

    resultsContainer.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-select-group]');
        if (!trigger) {
            return;
        }

        const { selectGroup: groupId } = trigger.dataset;
        const selectedGroup = latestGuestLookupResults.find(group => group.groupId === groupId);
        if (!selectedGroup) {
            return;
        }

        if (hiddenGroupInput) {
            hiddenGroupInput.value = selectedGroup.groupId;
        }

        if (selectedGroup.guests?.length) {
            nameInput.value = selectedGroup.primaryGuest || selectedGroup.guests[0].fullName;
        }

        setActiveGuestParty(selectedGroup);
        setGuestResponseMessage('');
        setLookupState(`Loaded guests for ${selectedGroup.primaryGuest || 'your party'}.`, 'success');
    });

    guestResponseList?.addEventListener('change', handleGuestResponseListInput);
    guestResponseList?.addEventListener('input', handleGuestResponseListInput);
}

function renderGuestLookupResults(container, groups) {
    container.innerHTML = groups.map((group, index) => {
        const guestList = group.guests?.map(guest => {
            const role = guest.isPlusOne ? ' (plus one)' : '';
            return `<li>${guest.fullName}${role}</li>`;
        }).join('') || '';

        return `
            <article class="guest-result-card" data-group-id="${group.groupId}">
                <div class="guest-result-header">
                    <div>
                        <p class="guest-result-label">Party ${index + 1}</p>
                        <p class="guest-result-title">${group.primaryGuest || 'Guest Party'}</p>
                    </div>
                    <button type="button" class="btn btn-secondary guest-result-select" data-select-group="${group.groupId}">Use This Party</button>
                </div>
                <p class="guest-result-summary">Guests on this invitation:</p>
                <ul class="guest-result-list">${guestList}</ul>
            </article>
        `;
    }).join('');
}

function setupRehearsalGuestLookup() {
    const lookupButton = document.getElementById('rehearsalGuestLookupButton');
    const nameInput = document.getElementById('rlName');
    const hiddenGroupInput = document.getElementById('rlGuestGroupId');
    const resultsContainer = document.getElementById('rehearsalGuestLookupResults');
    const messageElement = document.getElementById('rehearsalGuestLookupMessage');
    const guestResponseList = document.getElementById('rehearsalGuestResponseList');

    if (!lookupButton || !nameInput || !resultsContainer || !messageElement) {
        return;
    }

    const setLookupState = (text, variant = 'info') => {
        messageElement.textContent = text;
        messageElement.className = `guest-lookup-message is-${variant}`;
    };

    const resetResults = () => {
        latestRehearsalGuestLookupResults = [];
        resultsContainer.innerHTML = '';
        if (hiddenGroupInput) {
            hiddenGroupInput.value = '';
        }
        resetRehearsalGuestResponseSection();
    };

    lookupButton.addEventListener('click', async () => {
        const query = nameInput.value.trim();
        resetResults();

        if (!query) {
            setLookupState('Please enter your full name first.', 'error');
            return;
        }

        const nameParts = query.split(/\s+/).filter(Boolean);
        if (nameParts.length < 2) {
            setLookupState('Please enter your first and last name to continue.', 'error');
            return;
        }

        lookupButton.disabled = true;
        lookupButton.textContent = 'Searching...';
        setLookupState('Looking up your party...', 'info');

        try {
            const data = await window.KMDataClient.searchGuestGroups(query, 5, { requireRehearsalEligible: true });

            if (!data.success || !Array.isArray(data.results) || !data.results.length) {
                setLookupState('We could not find a party with that name. Double-check the spelling or reach out to us.', 'error');
                return;
            }

            latestRehearsalGuestLookupResults = data.results;
            renderRehearsalGuestLookupResults(resultsContainer, data.results);
            setLookupState('Select your party below to continue.', 'success');
        } catch (error) {
            console.error('Rehearsal guest lookup failed:', error);
            setLookupState('Something went wrong while searching. Please try again or contact us.', 'error');
        } finally {
            lookupButton.disabled = false;
            lookupButton.textContent = 'Find My Party';
        }
    });

    resultsContainer.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-select-rl-group]');
        if (!trigger) {
            return;
        }

        const { selectRlGroup: groupId } = trigger.dataset;
        const selectedGroup = latestRehearsalGuestLookupResults.find(group => group.groupId === groupId);
        if (!selectedGroup) {
            return;
        }

        if (hiddenGroupInput) {
            hiddenGroupInput.value = selectedGroup.groupId;
        }

        if (selectedGroup.guests?.length) {
            nameInput.value = selectedGroup.primaryGuest || selectedGroup.guests[0].fullName;
        }

        setRehearsalActiveGuestParty(selectedGroup);
        setRehearsalGuestResponseMessage('');
        setLookupState(`Loaded guests for ${selectedGroup.primaryGuest || 'your party'}.`, 'success');
    });

    guestResponseList?.addEventListener('change', handleRehearsalGuestResponseListInput);
}

function renderRehearsalGuestLookupResults(container, groups) {
    container.innerHTML = groups.map((group, index) => {
        const guestList = group.guests?.map(guest => {
            const role = guest.isPlusOne ? ' (plus one)' : '';
            return `<li>${guest.fullName}${role}</li>`;
        }).join('') || '';

        return `
            <article class="guest-result-card" data-group-id="${group.groupId}">
                <div class="guest-result-header">
                    <div>
                        <p class="guest-result-label">Party ${index + 1}</p>
                        <p class="guest-result-title">${group.primaryGuest || 'Guest Party'}</p>
                    </div>
                    <button type="button" class="btn btn-secondary guest-result-select" data-select-rl-group="${group.groupId}">Use This Party</button>
                </div>
                <p class="guest-result-summary">Guests on this invitation:</p>
                <ul class="guest-result-list">${guestList}</ul>
            </article>
        `;
    }).join('');
}

function resetRehearsalGuestResponseSection() {
    activeRehearsalGuestParty = null;
    rehearsalGuestResponseState.clear();
    const section = document.getElementById('rehearsalGuestResponseSection');
    const list = document.getElementById('rehearsalGuestResponseList');
    setRehearsalGuestResponseMessage('');
    if (section) {
        section.classList.add('hidden');
    }
    if (list) {
        list.innerHTML = '';
    }
}

function setRehearsalActiveGuestParty(group) {
    if (!group) {
        resetRehearsalGuestResponseSection();
        return;
    }
    const allGuests = Array.isArray(group.guests) ? group.guests : [];
    const eligibleGuests = allGuests.filter(guest => guest.isInvitedToRehearsalLunch);
    activeRehearsalGuestParty = {
        groupId: group.groupId,
        guests: eligibleGuests
    };
    rehearsalGuestResponseState.clear();
    activeRehearsalGuestParty.guests.forEach(guest => {
        const status = normalizeGuestStatus(guest.rsvpStatus);
        rehearsalGuestResponseState.set(guest.id, { status });
    });
    renderRehearsalGuestResponseSection();
}

function renderRehearsalGuestResponseSection() {
    const section = document.getElementById('rehearsalGuestResponseSection');
    const list = document.getElementById('rehearsalGuestResponseList');
    if (!section || !list) {
        return;
    }
    if (!activeRehearsalGuestParty) {
        section.classList.add('hidden');
        list.innerHTML = '';
        return;
    }
    section.classList.remove('hidden');

    list.innerHTML = activeRehearsalGuestParty.guests.map(guest => {
        const state = rehearsalGuestResponseState.get(guest.id) || {};
        const guestRole = guest.isPlusOne ? 'Plus One' : '';
        return `
            <div class="guest-response-card" data-rl-guest-card="${guest.id}">
                <div class="guest-response-header">
                    <p class="guest-response-name">${escapeHtml(guest.fullName || '')}</p>
                    ${guestRole ? `<p class="guest-response-tag">${guestRole}</p>` : ''}
                </div>
                <div class="guest-response-status">
                    ${renderRehearsalGuestStatusOption(guest.id, 'accepted', 'Yes, I’ll be there', state.status === 'accepted')}
                    ${renderRehearsalGuestStatusOption(guest.id, 'declined', 'No, I can’t make it', state.status === 'declined')}
                </div>
            </div>
        `;
    }).join('');
}

function renderRehearsalGuestStatusOption(guestId, value, label, isChecked) {
    return `
        <label>
            <input type="radio" name="rl-guest-status-${guestId}" value="${value}" data-rl-guest-status="${guestId}" ${isChecked ? 'checked' : ''}>
            <span>${label}</span>
        </label>
    `;
}

function handleRehearsalGuestResponseListInput(event) {
    const target = event.target;
    if (!activeRehearsalGuestParty || !target) {
        return;
    }

    if (target.matches('[data-rl-guest-status]')) {
        const guestId = Number(target.dataset.rlGuestStatus);
        const state = rehearsalGuestResponseState.get(guestId) || {};
        state.status = target.value;
        rehearsalGuestResponseState.set(guestId, state);
        setRehearsalGuestResponseMessage('');
    }
}

function setRehearsalGuestResponseMessage(message = '', variant = 'error') {
    const element = document.getElementById('rehearsalGuestResponseMessage');
    if (!element) {
        return;
    }
    element.textContent = message || '';
    element.classList.remove('is-success');
    if (message && variant === 'success') {
        element.classList.add('is-success');
    }
}

function getRehearsalGuestDisplayName(guestId) {
    const guest = activeRehearsalGuestParty?.guests?.find(item => item.id === guestId);
    return guest?.fullName || 'this guest';
}

function buildRehearsalGuestResponsesPayload() {
    if (!activeRehearsalGuestParty) {
        return [];
    }

    return activeRehearsalGuestParty.guests.map(guest => {
        const state = rehearsalGuestResponseState.get(guest.id) || {};
        return {
            guestId: guest.id,
            status: state.status || null,
            name: guest.fullName || ''
        };
    });
}

function validateRehearsalGuestResponses(responses) {
    if (!activeRehearsalGuestParty || !responses.length) {
        return { valid: false, message: 'Please look up your party and respond for each guest.' };
    }

    const incomplete = responses.find(response => !response.status);
    if (incomplete) {
        return { valid: false, message: `Please choose yes or no for ${getRehearsalGuestDisplayName(incomplete.guestId)}.` };
    }

    return { valid: true };
}

function resetGuestResponseSection() {
    activeGuestParty = null;
    guestResponseState.clear();
    const section = document.getElementById('guestResponseSection');
    const list = document.getElementById('guestResponseList');
    setGuestResponseMessage('');
    if (section) {
        section.classList.add('hidden');
    }
    if (list) {
        list.innerHTML = '';
    }
}

function setActiveGuestParty(group) {
    if (!group) {
        resetGuestResponseSection();
        return;
    }
    activeGuestParty = {
        groupId: group.groupId,
        guests: Array.isArray(group.guests) ? group.guests : []
    };
    guestResponseState.clear();
    activeGuestParty.guests.forEach(guest => {
        const status = normalizeGuestStatus(guest.rsvpStatus);
        const normalizedMealChoice = normalizeMealChoice(guest.mealChoice || '');
        guestResponseState.set(guest.id, {
            status,
            mealChoice: isGuestChild(guest) && status === 'accepted'
                ? currentChildMealLabel
                : normalizedMealChoice,
            nameOverride: '',
            originalName: guest.fullName
        });
    });
    renderGuestResponseSection();
}

function renderGuestResponseSection() {
    const section = document.getElementById('guestResponseSection');
    const list = document.getElementById('guestResponseList');
    if (!section || !list) {
        return;
    }
    if (!activeGuestParty) {
        section.classList.add('hidden');
        list.innerHTML = '';
        return;
    }
    section.classList.remove('hidden');

    list.innerHTML = activeGuestParty.guests.map(guest => {
        const state = guestResponseState.get(guest.id) || {};
        const displayName = (state.nameOverride && state.nameOverride.trim()) || guest.fullName;
        const isChild = isGuestChild(guest);
        const requiresNameField = guestRequiresName(guest);
        const mealWrapperClass = state.status === 'accepted' && !isChild ? 'guest-response-meal' : 'guest-response-meal hidden';
        const childMealWrapperClass = state.status === 'accepted' && isChild ? 'guest-response-meal' : 'guest-response-meal hidden';
        const nameInputHidden = requiresNameField && state.status !== 'accepted';
        const guestRole = guest.isPlusOne ? 'Plus One' : '';
        return `
            <div class="guest-response-card${requiresNameField ? ' is-guest-placeholder' : ''}" data-guest-card="${guest.id}">
                <div class="guest-response-header">
                    <p class="guest-response-name">${escapeHtml(displayName)}</p>
                    ${guestRole ? `<p class="guest-response-tag">${guestRole}</p>` : ''}
                </div>
                <div class="guest-response-status">
                    ${renderGuestStatusOption(guest.id, 'accepted', 'Joyfully Accepts', state.status === 'accepted')}
                    ${renderGuestStatusOption(guest.id, 'declined', 'Regretfully Declines', state.status === 'declined')}
                </div>
                <div class="${mealWrapperClass}" data-guest-meal-wrapper="${guest.id}">
                    <label>
                        Meal Preference
                        <select data-guest-meal="${guest.id}">
                            ${renderMealOptions(state.mealChoice)}
                        </select>
                    </label>
                </div>
                <div class="${childMealWrapperClass}" data-guest-child-meal-wrapper="${guest.id}">
                    <label>
                        Meal Preference
                        <span>${escapeHtml(currentChildMealLabel)}</span>
                    </label>
                </div>
                ${requiresNameField ? renderGuestNameInput(guest.id, state.nameOverride, requiresNameField, nameInputHidden) : ''}
            </div>
        `;
    }).join('');
}

function renderGuestStatusOption(guestId, value, label, isChecked) {
    return `
        <label>
            <input type="radio" name="guest-status-${guestId}" value="${value}" data-guest-status="${guestId}" ${isChecked ? 'checked' : ''}>
            <span>${label}</span>
        </label>
    `;
}

function renderMealOptions(selectedValue) {
    const normalizedSelectedValue = normalizeMealChoice(selectedValue);
    const options = [
        { value: '', label: 'Select a meal' },
        ...currentAdultMealOptions.map(meal => ({ value: meal, label: meal }))
    ];
    return options.map(option => `
        <option value="${escapeHtmlAttr(option.value)}" ${option.value === normalizedSelectedValue ? 'selected' : ''}>${escapeHtml(option.label)}</option>
    `).join('');
}

function renderGuestNameInput(guestId, currentValue = '', isRequired = false, isHidden = false) {
    const labelText = isRequired ? 'Guest Name *' : 'Guest Name';
    return `
        <div class="guest-response-name-input${isHidden ? ' hidden' : ''}" data-guest-name-wrapper="${guestId}">
            <label>
                ${labelText}
                <input type="text" placeholder="Enter their full name" data-guest-name="${guestId}" value="${escapeHtmlAttr(currentValue || '')}">
            </label>
        </div>
    `;
}

function handleGuestResponseListInput(event) {
    const target = event.target;
    if (!activeGuestParty || !target) {
        return;
    }

    if (target.matches('[data-guest-status]')) {
        const guestId = Number(target.dataset.guestStatus);
        const state = guestResponseState.get(guestId) || {};
        state.status = target.value;
        guestResponseState.set(guestId, state);
        setGuestResponseMessage('');
        const mealWrapper = document.querySelector(`[data-guest-meal-wrapper="${guestId}"]`);
        const childMealWrapper = document.querySelector(`[data-guest-child-meal-wrapper="${guestId}"]`);
        if (mealWrapper) {
            const guest = activeGuestParty.guests.find(g => g.id === guestId);
            mealWrapper.classList.toggle('hidden', state.status !== 'accepted' || isGuestChild(guest));
            if (state.status === 'accepted' && isGuestChild(guest)) {
                state.mealChoice = currentChildMealLabel;
                guestResponseState.set(guestId, state);
            }
        }
        if (childMealWrapper) {
            const guest = activeGuestParty.guests.find(g => g.id === guestId);
            childMealWrapper.classList.toggle('hidden', state.status !== 'accepted' || !isGuestChild(guest));
        }
        // For plus-one/placeholder guests: show name input only when attending.
        const guest = activeGuestParty.guests.find(g => g.id === guestId);
        if (guestRequiresName(guest)) {
            const nameWrapper = document.querySelector(`[data-guest-name-wrapper="${guestId}"]`);
            if (nameWrapper) {
                nameWrapper.classList.toggle('hidden', state.status !== 'accepted');
            }
        }
    } else if (target.matches('[data-guest-meal]')) {
        const guestId = Number(target.dataset.guestMeal);
        const state = guestResponseState.get(guestId) || {};
        state.mealChoice = target.value;
        guestResponseState.set(guestId, state);
    } else if (target.matches('[data-guest-name]')) {
        const guestId = Number(target.dataset.guestName);
        const state = guestResponseState.get(guestId) || {};
        state.nameOverride = target.value;
        guestResponseState.set(guestId, state);
        const card = target.closest('[data-guest-card]');
        const nameEl = card?.querySelector('.guest-response-name');
        if (nameEl) {
            nameEl.textContent = target.value.trim() || state.originalName || nameEl.textContent;
        }
    }
}

function getGuestDisplayName(guestId) {
    const guest = activeGuestParty?.guests?.find(item => item.id === guestId);
    const state = guestResponseState.get(guestId);
    const override = state?.nameOverride?.trim();
    return override || guest?.fullName || 'this guest';
}

function validateGuestResponses(responses) {
    if (!activeGuestParty || !responses.length) {
        return { valid: false, message: 'Please look up your party and respond for each guest.' };
    }

    const incomplete = responses.find(response => !response.status);
    if (incomplete) {
        return { valid: false, message: `Please choose accept or decline for ${getGuestDisplayName(incomplete.guestId)}.` };
    }

    const missingMeal = responses.find(response => {
        if (response.status !== 'accepted') {
            return false;
        }
        const guest = activeGuestParty.guests.find(g => g.id === response.guestId);
        if (isGuestChild(guest)) {
            return false;
        }
        return !response.mealChoice;
    });
    if (missingMeal) {
        return { valid: false, message: `Select a meal for ${getGuestDisplayName(missingMeal.guestId)}.` };
    }

    const missingGuestName = responses.find(response => {
        if (response.status !== 'accepted') return false;
        const guest = activeGuestParty.guests.find(g => g.id === response.guestId);
        return guestRequiresName(guest) && !response.name?.trim();
    });
    if (missingGuestName) {
        return { valid: false, message: 'Please enter the name for your plus one.' };
    }

    return { valid: true };
}

function buildGuestResponsesPayload() {
    if (!activeGuestParty) {
        return [];
    }
    return activeGuestParty.guests.map(guest => {
        const state = guestResponseState.get(guest.id) || {};
        return {
            guestId: guest.id,
            status: state.status || null,
            mealChoice: state.status === 'accepted'
                ? (isGuestChild(guest) ? currentChildMealLabel : (state.mealChoice || ''))
                : '',
            name: state.nameOverride?.trim() || undefined
        };
    });
}

function parseBooleanFlag(value) {
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        return value === 1;
    }
    if (typeof value !== 'string') {
        return false;
    }

    const normalized = value.trim().toLowerCase();
    if (!normalized) {
        return false;
    }

    if (['true', '1', 'yes', 'y'].includes(normalized)) {
        return true;
    }

    if (['false', '0', 'no', 'n'].includes(normalized)) {
        return false;
    }

    return false;
}

function isGuestChild(guest = {}) {
    return parseBooleanFlag(
        guest.isChild
        ?? guest.is_child
        ?? guest.child
        ?? guest.children
        ?? false
    );
}

function isGuestPlaceholderName(name = '') {
    return /\b(guest|plus\s*one)\b/i.test(String(name || ''));
}

function guestRequiresName(guest = {}) {
    return Boolean(guest?.isPlusOne || guest?.is_plus_one || isGuestPlaceholderName(guest?.fullName || guest?.full_name));
}

function setGuestResponseMessage(message = '', variant = 'error') {
    const element = document.getElementById('guestResponseMessage');
    if (!element) {
        return;
    }
    element.textContent = message || '';
    element.classList.remove('is-success');
    if (message && variant === 'success') {
        element.classList.add('is-success');
    }
}

function normalizeGuestStatus(value) {
    const normalized = (value || '').toLowerCase();
    if (['accepted', 'declined', 'pending'].includes(normalized)) {
        return normalized === 'pending' ? null : normalized;
    }
    return null;
}

function normalizeMealChoice(value) {
    const normalized = (value || '').toString().trim();
    if (!normalized) {
        return '';
    }
    const legacy = LEGACY_MEAL_VALUE_MAP[normalized.toLowerCase()];
    return legacy || normalized;
}

async function handleRehearsalLunchSubmit(form) {
    const submitButton = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    if (!data.rlGuestGroupId) {
        setRehearsalGuestResponseMessage('Please find your party first.');
        showMessage('rehearsalLunchRsvpMessage', 'Please look up your party before submitting your RSVP.', 'error');
        return;
    }

    const guestResponses = buildRehearsalGuestResponsesPayload();
    const validation = validateRehearsalGuestResponses(guestResponses);
    if (!validation.valid) {
        setRehearsalGuestResponseMessage(validation.message || 'Please complete the RSVP for each guest.');
        showMessage('rehearsalLunchRsvpMessage', validation.message || 'Please complete the RSVP for each guest.', 'error');
        return;
    }

    submitButton?.setAttribute('disabled', 'disabled');
    submitButton?.classList.add('is-loading');

    try {
        for (const response of guestResponses) {
            await window.KMDataClient.submitRehearsalLunchRsvp({
                fullName: response.name,
                rsvpStatus: response.status
            });
        }
        showMessage('rehearsalLunchRsvpMessage', 'Got it! Thanks for your RSVP.', 'success');
        form.reset();
        resetRehearsalGuestResponseSection();
    } catch (error) {
        console.error('Unable to submit rehearsal lunch RSVP:', error);
        showMessage('rehearsalLunchRsvpMessage', error.message || 'Unable to submit. Please try again.', 'error');
    } finally {
        submitButton?.removeAttribute('disabled');
        submitButton?.classList.remove('is-loading');
    }
}

async function handleAddressSubmit(form) {
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);

    try {
        const result = await window.KMDataClient.submitAddress(data);
        showMessage('addressMessage', result.message || 'Thank you! Your address has been saved.', 'success');
        form.reset();
    } catch (error) {
        console.error('Unable to save address:', error);
        showMessage('addressMessage', 'We could not save your address right now. Please try again later.', 'error');
    }
}

async function handleRSVPSubmit(form) {
    const submitButton = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    const payload = {
        name: data.rsvpName,
        email: data.rsvpEmail,
        dietaryRestrictions: data.dietaryRestrictions || '',
        dietary_restrictions: data.dietaryRestrictions || '',
        specialMessage: data.specialMessage || '',
        special_message: data.specialMessage || '',
        songRequest: data.songRequest || '',
        song_request: data.songRequest || '',
        guestGroupId: data.guestGroupId || '',
        guest_group_id: data.guestGroupId || ''
    };

    if (!payload.guestGroupId) {
        setGuestResponseMessage('Please find your party first.');
        showMessage('rsvpMessage', 'Please look up your party before submitting your RSVP.', 'error');
        return;
    }

    const guestResponses = buildGuestResponsesPayload();
    const validation = validateGuestResponses(guestResponses);
    if (!validation.valid) {
        setGuestResponseMessage(validation.message || 'Please complete the RSVP for each guest.');
        showMessage('rsvpMessage', validation.message || 'Please complete the RSVP for each guest.', 'error');
        return;
    }

    payload.guestResponses = guestResponses;
    payload.guest_responses = guestResponses.map(response => ({
        guestId: response.guestId,
        guest_id: response.guestId,
        status: response.status,
        mealChoice: response.mealChoice,
        meal_choice: response.mealChoice,
        name: response.name
    }));
    payload.attending = guestResponses.some(response => response.status === 'accepted');
    const attendingCount = guestResponses.filter(response => response.status === 'accepted').length;
    if (attendingCount > 0) {
        payload.guestCount = attendingCount;
        payload.guest_count = attendingCount;
    }

    submitButton?.setAttribute('disabled', 'disabled');
    submitButton?.classList.add('is-loading');

    try {
        const result = await window.KMDataClient.submitRsvp(payload);

        showMessage('rsvpMessage', result.message || 'Thank you for your RSVP!', 'success');
        form.reset();
        resetGuestResponseSection();
    } catch (error) {
        console.error('Unable to submit RSVP:', error);
        showMessage('rsvpMessage', 'We could not save your RSVP. Please try again or contact us directly.', 'error');
    } finally {
        submitButton?.removeAttribute('disabled');
        submitButton?.classList.remove('is-loading');
    }
}

function showMessage(elementId, message, type) {
    const messageEl = document.getElementById(elementId);
    messageEl.textContent = message;
    messageEl.className = `message ${type}`;
    messageEl.style.display = 'block';
    
    setTimeout(() => {
        messageEl.style.display = 'none';
    }, 5000);
}

function isFundRegistryItem(item) {
    const type = String(item?.item_type || '').toLowerCase();
    if (type === 'fund' || type === 'cash_gift' || type === 'cashgift') {
        return true;
    }
    const hints = [
        item?.action_label,
        item?.category,
        item?.store_name,
        item?.name
    ].map(value => String(value || '').toLowerCase());
    return hints.some(value =>
        value.includes('contribute') ||
        value.includes('cash gift') ||
        value.includes('fund')
    );
}

function shouldDisplayRegistryItem(item) {
    if (isFundRegistryItem(item)) {
        return true;
    }

    const desired = typeof item.quantity_requested === 'number' ? item.quantity_requested : null;
    const purchasedCount = typeof item.quantity_purchased === 'number' ? item.quantity_purchased : 0;

    if (desired === null) {
        return !item.is_purchased;
    }

    return purchasedCount < desired;
}

function isRegistrySectionRelevant() {
    if (registryRefreshState.sectionVisible) {
        return true;
    }
    if (window.location.hash === '#registry') {
        return true;
    }
    const section = document.getElementById('registry');
    if (!section) {
        return false;
    }
    const rect = section.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
}

function getRegistryItemActionLabel(item, purchased, isFund) {
    if (item.action_label) {
        return String(item.action_label);
    }
    if (isFund) {
        return 'Contribute';
    }
    return purchased ? 'View Item' : 'View & Purchase';
}

async function refreshRegistryItems({ reason = 'manual', showLoading = false, minIntervalMs = 0, force = false } = {}) {
    const loadingEl = document.getElementById('registryLoading');
    const errorEl = document.getElementById('registryError');
    const gridEl = document.getElementById('registryGrid');
    if (!gridEl) return;

    if (registryRefreshState.inFlight) {
        return registryRefreshState.inFlight;
    }

    const now = Date.now();
    if (!force && now - registryRefreshState.lastRefreshAttemptAt < minIntervalMs) {
        return;
    }

    registryRefreshState.lastRefreshAttemptAt = now;
    registryRefreshState.inFlight = (async () => {
        if (showLoading) {
            loadingEl?.style.setProperty('display', 'block');
        }
        errorEl?.classList.add('hidden');

        try {
            const result = await window.KMDataClient.getRegistryItems();
            loadingEl?.style.setProperty('display', 'none');

            if (!result.items || result.items.length === 0) {
                if (!result.success) {
                    if (errorEl) {
                        errorEl.textContent = 'Registry items could not be loaded right now. Please use the link below.';
                        errorEl.classList.remove('hidden');
                    }
                } else {
                    gridEl.innerHTML = '<p class="registry-empty">All registry items have been fulfilled. Thank you!</p>';
                }
                return;
            }

            const visibleItems = result.items.filter(shouldDisplayRegistryItem);

            if (visibleItems.length === 0) {
                gridEl.innerHTML = '<p class="registry-empty">All registry items have been fulfilled. Thank you!</p>';
                return;
            }

            gridEl.replaceChildren(...visibleItems.map(renderRegistryCard));

            if (!result.success && errorEl) {
                errorEl.textContent = 'Showing cached registry items — live refresh is temporarily unavailable.';
                errorEl.classList.remove('hidden');
            }
        } catch (error) {
            loadingEl?.style.setProperty('display', 'none');
            console.warn(`Registry items unavailable (${reason}):`, error);
            if (errorEl) {
                errorEl.textContent = 'Registry items could not be loaded right now. Please use the link below.';
                errorEl.classList.remove('hidden');
            }
        } finally {
            registryRefreshState.inFlight = null;
        }
    })();

    return registryRefreshState.inFlight;
}

function initRegistryRefreshTriggers() {
    if (registryRefreshState.initialized) return;
    registryRefreshState.initialized = true;

    const registrySection = document.getElementById('registry');
    if (registrySection && 'IntersectionObserver' in window) {
        registryRefreshState.observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                registryRefreshState.sectionVisible = entry.isIntersecting;
                if (entry.isIntersecting) {
                    refreshRegistryItems({
                        reason: 'section-visible',
                        minIntervalMs: REGISTRY_VISIBILITY_COOLDOWN_MS
                    }).catch(error => {
                        console.warn('Registry visibility refresh failed:', error);
                    });
                }
            }
        }, { threshold: REGISTRY_VISIBILITY_THRESHOLD });
        registryRefreshState.observer.observe(registrySection);
    }

    const throttledActivityRefresh = () => {
        if (Date.now() - registryRefreshState.lastRefreshAttemptAt < REGISTRY_ACTIVITY_COOLDOWN_MS) {
            return;
        }
        if (!isRegistrySectionRelevant()) {
            return;
        }
        refreshRegistryItems({
            reason: 'activity',
            minIntervalMs: REGISTRY_ACTIVITY_COOLDOWN_MS
        }).catch(error => {
            console.warn('Registry activity refresh failed:', error);
        });
    };

    REGISTRY_ACTIVITY_EVENTS.forEach(eventName => {
        window.addEventListener(eventName, throttledActivityRefresh, { passive: true });
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') {
            return;
        }
        if (!isRegistrySectionRelevant()) {
            return;
        }
        refreshRegistryItems({
            reason: 'tab-visible',
            minIntervalMs: REGISTRY_VISIBILITY_COOLDOWN_MS
        }).catch(error => {
            console.warn('Registry tab visibility refresh failed:', error);
        });
    });

    registryRefreshState.intervalId = window.setInterval(() => {
        refreshRegistryItems({
            reason: 'interval',
            force: true
        }).catch(error => {
            console.warn('Registry interval refresh failed:', error);
        });
    }, REGISTRY_REFRESH_INTERVAL_MS);

    window.addEventListener('pagehide', () => {
        if (registryRefreshState.intervalId) {
            window.clearInterval(registryRefreshState.intervalId);
            registryRefreshState.intervalId = null;
        }
        if (registryRefreshState.observer) {
            registryRefreshState.observer.disconnect();
            registryRefreshState.observer = null;
        }
    }, { once: true });
}

// Registry Management
async function initRegistry() {
    const registryLink = document.querySelector('.registry-direct-link a');
    if (registryLink) {
        registryLink.href = getRegistryPageUrl();
    }

    const config = window.KMSiteConfig?.getSync?.();
    if (!window.KMSiteConfig?.isSupabaseConfigured?.(config)) {
        return;
    }

    const gridEl = document.getElementById('registryGrid');

    if (!gridEl) return;
    initRegistryRefreshTriggers();
    await refreshRegistryItems({ reason: 'initial', showLoading: true, force: true });
}

function renderRegistryCard(item) {
    const purchased = Boolean(item.is_purchased);
    const isFund = isFundRegistryItem(item);
    const itemName = String(item.name || '');
    const itemUrl = item.product_url || getRegistryPageUrl();
    const cardImageUrl = item.resolved_image_url || item.registry_image_url || item.image_url || null;
    const price = typeof item.price === 'number' ? `$${item.price.toFixed(2)}` : '';

    const article = document.createElement('article');
    article.className = `registry-card${purchased ? ' registry-card--purchased' : ''}`;
    article.setAttribute('aria-label', itemName + (purchased ? ' (purchased)' : ''));

    // Media section
    const media = document.createElement('div');
    media.className = 'registry-card-media';

    if (cardImageUrl) {
        const img = document.createElement('img');
        img.src = String(cardImageUrl);
        img.alt = itemName;
        img.className = 'registry-card-img';
        img.loading = 'lazy';
        img.addEventListener('error', () => { img.style.display = 'none'; });
        media.appendChild(img);
    } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'registry-card-img registry-card-img--placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
        media.appendChild(placeholder);
    }

    if (purchased) {
        const badge = document.createElement('span');
        badge.className = 'registry-card-badge';
        badge.textContent = 'Purchased';
        media.appendChild(badge);
    }

    article.appendChild(media);

    // Body section
    const body = document.createElement('div');
    body.className = 'registry-card-body';

    if (item.store_name) {
        const storeEl = document.createElement('p');
        storeEl.className = 'registry-card-store';
        storeEl.textContent = String(item.store_name);
        body.appendChild(storeEl);
    } else if (isFund) {
        const typeEl = document.createElement('p');
        typeEl.className = 'registry-card-store';
        typeEl.textContent = 'Cash Fund';
        body.appendChild(typeEl);
    }

    const nameEl = document.createElement('h3');
    nameEl.className = 'registry-card-name';
    nameEl.textContent = itemName;
    body.appendChild(nameEl);

    if (price) {
        const priceEl = document.createElement('p');
        priceEl.className = 'registry-card-price';
        priceEl.textContent = price;
        body.appendChild(priceEl);
    }

    const desired = typeof item.quantity_requested === 'number' ? item.quantity_requested : null;
    const purchasedCount = typeof item.quantity_purchased === 'number' ? item.quantity_purchased : 0;
    const remaining = desired !== null ? Math.max(0, desired - purchasedCount) : null;
    
    if (desired !== null) {
        const qtyWrap = document.createElement('div');
        qtyWrap.className = 'registry-card-qty-wrap';
    
        if (remaining > 0) {
            const remainingEl = document.createElement('span');
            remainingEl.className = 'registry-card-qty';
            remainingEl.textContent = `${remaining} still needed`;
            qtyWrap.appendChild(remainingEl);
        }
    
        const detailEl = document.createElement('span');
        detailEl.className = 'registry-card-qty-detail';
        detailEl.textContent = `${purchasedCount} purchased / ${desired} desired`;
        qtyWrap.appendChild(detailEl);
    
        body.appendChild(qtyWrap);
    }

    const link = document.createElement('a');
    link.href = itemUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'btn btn-secondary registry-card-btn';
    link.textContent = getRegistryItemActionLabel(item, purchased, isFund);
    if (purchased) {
        link.setAttribute('aria-label', itemName + ' has been purchased');
    }
    body.appendChild(link);

    article.appendChild(body);
    return article;
}

function getRegistryPageUrl() {
    const config = window.KMSiteConfig?.getSync?.();
    return config?.registryPageUrl || window.KMSiteConfig?.DEFAULT_CONFIG?.registryPageUrl || '';
}

// Accommodation map + interactions
async function initAccommodationsMap() {
    const mapContainer = document.getElementById('accommodationMap');
    if (!mapContainer || typeof L === 'undefined') {
        return;
    }

    const geocodeCacheKey = 'accommodationGeoCache';
    let geocodeCache = {};

    try {
        geocodeCache = JSON.parse(localStorage.getItem(geocodeCacheKey) || '{}');
    } catch (error) {
        console.warn('Unable to read geocode cache, starting fresh.', error);
    }

    const saveGeocodeCache = () => {
        try {
            localStorage.setItem(geocodeCacheKey, JSON.stringify(geocodeCache));
        } catch (error) {
            console.warn('Unable to persist geocode cache.', error);
        }
    };

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const geocodeAddress = async (address) => {
        if (!address) {
            return null;
        }
        if (geocodeCache[address]) {
            return geocodeCache[address];
        }
        try {
            const params = new URLSearchParams({
                format: 'json',
                limit: '1',
                q: address
            });
            const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
                headers: {
                    'Accept-Language': 'en-US,en;q=0.9'
                }
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            if (!data.length) {
                return null;
            }
            const coords = {
                lat: parseFloat(data[0].lat),
                lng: parseFloat(data[0].lon)
            };
            geocodeCache[address] = coords;
            saveGeocodeCache();
            await sleep(1200); // respect Nominatim rate limits
            return coords;
        } catch (error) {
            console.error('Geocoding failed for', address, error);
            return null;
        }
    };

    const accommodationElements = Array.from(document.querySelectorAll('.accommodation-item'));
    const accommodations = [];

    for (const [index, element] of accommodationElements.entries()) {
        let lat = parseFloat(element.dataset.lat);
        let lng = parseFloat(element.dataset.lng);
        const address = element.dataset.address || element.querySelector('.accommodation-address')?.textContent.trim() || '';

        if ((Number.isNaN(lat) || Number.isNaN(lng)) && address) {
            const coords = await geocodeAddress(address);
            if (coords) {
                lat = coords.lat;
                lng = coords.lng;
                element.dataset.lat = coords.lat;
                element.dataset.lng = coords.lng;
            }
        }

        if (Number.isNaN(lat) || Number.isNaN(lng)) {
            continue;
        }

        accommodations.push({
            id: element.dataset.accommodationId || `accommodation-${index}`,
            name: element.querySelector('.accommodation-name')?.textContent.trim() || 'Accommodation',
            address,
            lat,
            lng,
            element
        });
    }

    const venueCard = document.querySelector('[data-venue-card="hollins-house"]');
    let venuePoint = null;

    if (venueCard) {
        let venueLat = parseFloat(venueCard.dataset.lat);
        let venueLng = parseFloat(venueCard.dataset.lng);
        const venueAddress = venueCard.dataset.address || venueCard.querySelector('.address')?.textContent.replace(/\s+/g, ' ').trim() || '20 Clubhouse Rd, Santa Cruz, CA 95060';

        if ((Number.isNaN(venueLat) || Number.isNaN(venueLng)) && venueAddress) {
            const coords = await geocodeAddress(venueAddress);
            if (coords) {
                venueLat = coords.lat;
                venueLng = coords.lng;
                venueCard.dataset.lat = coords.lat;
                venueCard.dataset.lng = coords.lng;
            }
        }

        if (!Number.isNaN(venueLat) && !Number.isNaN(venueLng)) {
            venuePoint = {
                id: 'venue-hollins-house',
                name: 'The Hollins House (Venue)',
                address: venueAddress,
                lat: venueLat,
                lng: venueLng,
                element: venueCard,
                isVenue: true
            };
        }
    }

    const mapPoints = venuePoint ? [...accommodations, venuePoint] : accommodations;

    if (!mapPoints.length) {
        mapContainer.innerHTML = '<p class="map-empty">Map data is unavailable at the moment.</p>';
        return;
    }

    const averageLat = mapPoints.reduce((sum, acc) => sum + acc.lat, 0) / mapPoints.length;
    const averageLng = mapPoints.reduce((sum, acc) => sum + acc.lng, 0) / mapPoints.length;

    const map = L.map(mapContainer, { scrollWheelZoom: false }).setView([averageLat, averageLng], 12);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd'
    }).addTo(map);

    map.scrollWheelZoom.disable();
    mapContainer.addEventListener('mouseenter', () => map.scrollWheelZoom.enable());
    mapContainer.addEventListener('mouseleave', () => map.scrollWheelZoom.disable());

    const defaultStyle = {
        radius: 8,
        color: '#7A9A1F',
        weight: 2,
        fillColor: '#7A9A1F',
        fillOpacity: 0.85
    };
    const activeStyle = {
        ...defaultStyle,
        radius: 11,
        color: '#FFFFFF',
        weight: 3,
        fillOpacity: 1
    };
    const venueStyle = {
        radius: 12,
        color: '#2E3A1C',
        weight: 3,
        fillColor: '#2E3A1C',
        fillOpacity: 0.95
    };
    const venueActiveStyle = {
        ...venueStyle,
        radius: 14,
        color: '#FFFFFF'
    };

    const markers = {};
    let activeId = null;
    const bounds = [];

    const getMarkerStyle = (point, isActive) => {
        if (point.isVenue) {
            return isActive ? venueActiveStyle : venueStyle;
        }
        return isActive ? activeStyle : defaultStyle;
    };

    const toggleElementState = (point, isActive) => {
        if (!point.element) {
            return;
        }
        if (point.isVenue) {
            point.element.classList.toggle('venue-active', isActive);
        } else {
            point.element.classList.toggle('active', isActive);
        }
    };

    const setActive = (id) => {
        if (activeId === id) return;
        activeId = id;

        mapPoints.forEach((point) => {
            const isActive = point.id === id;
            toggleElementState(point, isActive);
            const marker = markers[point.id];
            if (marker && marker.setStyle) {
                marker.setStyle(getMarkerStyle(point, isActive));
            }
            if (!isActive && marker) {
                marker.closePopup();
            }
        });
    };

    const clearActive = () => {
        activeId = null;
        mapPoints.forEach((point) => {
            toggleElementState(point, false);
            const marker = markers[point.id];
            if (marker) {
                marker.setStyle(getMarkerStyle(point, false));
                marker.closePopup();
            }
        });
    };

    const focusCard = (element) => {
        if (!element) return;
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.focus({ preventScroll: true });
    };

    mapPoints.forEach((point) => {
        const marker = L.circleMarker([point.lat, point.lng], getMarkerStyle(point, false)).addTo(map);
        marker.bindPopup(`<strong>${point.name}</strong><br>${point.address}`);
        marker.bindTooltip(point.isVenue ? `${point.name}` : point.name, { direction: 'top', offset: [0, -8] });
        markers[point.id] = marker;
        bounds.push([point.lat, point.lng]);

        marker.on('mouseover', () => setActive(point.id));
        marker.on('mouseout', () => {
            if (activeId === point.id) {
                clearActive();
            }
        });
        marker.on('click', () => {
            setActive(point.id);
            marker.openPopup();
            focusCard(point.element);
        });

        if (point.element) {
            point.element.addEventListener('mouseenter', () => {
                setActive(point.id);
            });

            point.element.addEventListener('mouseleave', () => {
                if (activeId === point.id) {
                    clearActive();
                }
            });

            point.element.addEventListener('focus', () => setActive(point.id));
            point.element.addEventListener('blur', () => {
                if (activeId === point.id) {
                    clearActive();
                }
            });
        }
    });

    if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [30, 30] });
    }
}

function initAccommodationScrollHint() {
    const list = document.querySelector('.accommodation-list');
    const hint = document.querySelector('.accommodation-scroll-hint');

    if (!list || !hint) {
        return;
    }

    const updateHintVisibility = () => {
        const isScrollable = list.scrollHeight - list.clientHeight > 2;
        if (!isScrollable) {
            hint.classList.add('is-hidden');
            return;
        }

        const reachedBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 2;
        hint.classList.toggle('is-hidden', reachedBottom);
    };

    list.addEventListener('scroll', updateHintVisibility);
    window.addEventListener('resize', updateHintVisibility);
    updateHintVisibility();
}

function initFaqAccordions() {
    document.querySelectorAll('.faq-question').forEach(button => {
        button.addEventListener('click', () => {
            const expanded = button.getAttribute('aria-expanded') === 'true';
            const answer = button.nextElementSibling;
            button.setAttribute('aria-expanded', String(!expanded));
            if (answer) {
                if (expanded) {
                    answer.setAttribute('hidden', '');
                } else {
                    answer.removeAttribute('hidden');
                }
            }
        });
    });
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(value) {
    return escapeHtml(value).replace(/"/g, '&quot;');
}
