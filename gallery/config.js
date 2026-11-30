// Public image sources. Originals are served from Cloudflare R2 via custom domain.
// Run scripts/upload-gallery-r2.sh to publish/reconcile all 500 originals.
window.KM_GALLERY_CONFIG = Object.freeze({
    originalBaseUrl: 'https://photos.kennyandmorgan.com/originals',
    referencePreviewBaseUrl: 'https://pictime7eus1public-pub-hdf3hecqdpaqeuev.a02.azurefd.net/pictures/54/528/54528078/ur8ayzq441tw678q6c/lowres',
});
