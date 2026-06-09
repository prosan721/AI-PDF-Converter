// Global State
let frontImg = null;
let backImg = null;
let frontRotation = 0; // 0, 90, 180, 270
let backRotation = 0;  // 0, 90, 180, 270
let currentFilter = 'original'; // 'original', 'scan', 'grayscale', 'high-contrast'
let currentLayout = 'vertical';  // 'vertical', 'horizontal'
let currentLayoutMode = 'multipage'; // 'multipage' or 'combine'
let optimizedPDFBlob = null;
let isOptimizing = false;

// Cropper State
let cropSide = null; // 'front' or 'back'
let cropImage = null; // current image being cropped
let activeCropPreset = 'free'; // 'free', '1-1', 'id-card', 'a4'
let frontCrop = null; // { x, y, w, h } in natural image coordinates
let backCrop = null;  // { x, y, w, h } in natural image coordinates
let cropRect = { x: 0, y: 0, w: 0, h: 0 }; // in cropper canvas coordinates
let cropperImageScale = 1.0;
let cropperOffsetX = 0;
let cropperOffsetY = 0;
let isDraggingCrop = false;
let cropDragMode = null; // 'move', 'resize-nw', 'resize-ne', 'resize-se', 'resize-sw'
let dragStart = { x: 0, y: 0 };
let initialRect = { x: 0, y: 0, w: 0, h: 0 };

// Local Phone Sync Configuration
const SERVER_URL = window.location.origin.includes(':5173') ? 'http://localhost:3000' : window.location.origin;
let syncPollInterval = null;

// DOM Elements
const elements = {
    frontDropzone: document.getElementById('front-dropzone'),
    backDropzone: document.getElementById('back-dropzone'),
    frontInput: document.getElementById('front-file-input'),
    backInput: document.getElementById('back-file-input'),
    frontPlaceholder: document.getElementById('front-placeholder'),
    backPlaceholder: document.getElementById('back-placeholder'),
    frontPreviewCont: document.getElementById('front-preview-container'),
    backPreviewCont: document.getElementById('back-preview-container'),
    frontPreviewImg: document.getElementById('front-preview-img'),
    backPreviewImg: document.getElementById('back-preview-img'),
    btnRotateFront: document.getElementById('btn-rotate-front'),
    btnRotateBack: document.getElementById('btn-rotate-back'),
    btnRemoveFront: document.getElementById('btn-remove-front'),
    btnRemoveBack: document.getElementById('btn-remove-back'),
    
    // Crop Modal Elements
    btnCropFront: document.getElementById('btn-crop-front'),
    btnCropBack: document.getElementById('btn-crop-back'),
    cropModal: document.getElementById('crop-modal'),
    btnCloseCropModal: document.getElementById('btn-close-crop-modal'),
    btnCropCancel: document.getElementById('btn-crop-cancel'),
    btnCropApply: document.getElementById('btn-crop-apply'),
    btnCropReset: document.getElementById('btn-crop-reset'),
    cropperCanvas: document.getElementById('cropper-canvas'),
    ratioBtns: document.querySelectorAll('.ratio-btn'),

    // Local Phone Sync PC Elements
    syncQrCode: document.getElementById('sync-qr-code'),
    syncUrl: document.getElementById('sync-url'),
    syncedFilesList: document.getElementById('synced-files-list'),

    // Local Phone Sync Mobile Elements
    mobileSyncContainer: document.getElementById('mobile-sync-container'),
    mobileAuthSection: document.getElementById('mobile-auth-section'),
    mobileUploadSection: document.getElementById('mobile-upload-section'),
    mobilePasscode: document.getElementById('mobile-passcode'),
    btnMobileLogin: document.getElementById('btn-mobile-login'),
    loginError: document.getElementById('login-error'),
    mobileDropzone: document.getElementById('mobile-dropzone'),
    mobileFileInput: document.getElementById('mobile-file-input'),
    mobileDocInput: document.getElementById('mobile-doc-input'),
    mobilePreviewCont: document.getElementById('mobile-preview-container'),
    mobilePreviewImg: document.getElementById('mobile-preview-img'),
    mobilePreviewDoc: document.getElementById('mobile-preview-doc'),
    mobilePreviewDocName: document.getElementById('mobile-preview-doc-name'),
    mobilePlaceholderIcon: document.getElementById('mobile-placeholder-icon'),
    mobilePlaceholderLabel: document.getElementById('mobile-placeholder-label'),
    mobilePlaceholderSubtext: document.getElementById('mobile-placeholder-subtext'),
    tabPhoto: document.getElementById('tab-photo'),
    tabDocument: document.getElementById('tab-document'),
    btnMobileUpload: document.getElementById('btn-mobile-upload'),
    btnMobileLogout: document.getElementById('btn-mobile-logout'),
    
    // PDF Layout Mode Elements
    modeMultipage: document.getElementById('mode-multipage'),
    modeCombine: document.getElementById('mode-combine'),
    layoutDirectionRow: document.getElementById('layout-direction-row'),
    layoutSpacingGrid: document.getElementById('layout-spacing-grid'),
    
    // Filters
    filterBtns: document.querySelectorAll('.filter-btn'),
    
    // Layout
    layoutVertical: document.getElementById('layout-vertical'),
    layoutHorizontal: document.getElementById('layout-horizontal'),
    spacingSlider: document.getElementById('spacing-slider'),
    spacingVal: document.getElementById('spacing-val'),
    marginSlider: document.getElementById('margin-slider'),
    marginVal: document.getElementById('margin-val'),
    docTypeSelect: document.getElementById('doc-type'),
    
    // Compressor
    sizeLimitSelect: document.getElementById('size-limit-select'),
    sizeLimitInput: document.getElementById('size-limit-input'),
    customSizeUnit: document.getElementById('custom-size-unit'),
    sizeTargetDisplay: document.getElementById('pdf-size-target'),
    outputFilename: document.getElementById('output-filename'),
    
    // Viewport & Actions
    viewport: document.getElementById('preview-viewport'),
    mainCanvas: document.getElementById('output-canvas'),
    emptyState: document.getElementById('empty-preview-state'),
    sizeDisplay: document.getElementById('pdf-size-display'),
    sizeProgress: document.getElementById('pdf-size-progress'),
    engineStatus: document.getElementById('engine-status'),
    aiPulse: document.getElementById('ai-pulse-indicator'),
    btnDownload: document.getElementById('btn-download-pdf'),
    btnReset: document.getElementById('btn-reset-workspace')
};

// Initialize App
function init() {
    setupDragAndDrop();
    setupEventListeners();
    
    // Responsive routing: Detect if user is on mobile
    if (window.innerWidth <= 768) {
        elements.mobileSyncContainer.classList.remove('hidden');
        document.querySelector('.app-container').classList.add('hidden');
        initMobileSync();
    } else {
        elements.mobileSyncContainer.classList.add('hidden');
        document.querySelector('.app-container').classList.remove('hidden');
        initPCSync();
    }
}

// ----------------------------------------------------
// File Upload & Drag-and-Drop Management
// ----------------------------------------------------
function setupDragAndDrop() {
    const zones = [
        { dropzone: elements.frontDropzone, input: elements.frontInput, side: 'front' },
        { dropzone: elements.backDropzone, input: elements.backInput, side: 'back' }
    ];

    zones.forEach(({ dropzone, input, side }) => {
        // Trigger file input click
        dropzone.addEventListener('click', (e) => {
            if (e.target.closest('.upload-overlay') || e.target.classList.contains('action-btn-sm')) {
                return; // don't click input if clicking action buttons
            }
            input.click();
        });

        // File selected
        input.addEventListener('change', (e) => {
            handleFiles(e.target.files, side);
        });

        // Drag events
        ['dragenter', 'dragover'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.add('drag-over');
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.remove('drag-over');
            }, false);
        });

        // Handle drop
        dropzone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            handleFiles(files, side);
        });
    });
}

function handleFiles(files, side) {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!file.type.startsWith('image/')) {
        alert("Please upload an image file (JPG or PNG).");
        return;
    }

    // Set loading indicator visual
    const placeholder = side === 'front' ? elements.frontPlaceholder : elements.backPlaceholder;
    const label = placeholder.querySelector('.upload-label');
    const originalText = label.textContent;
    label.textContent = "Loading image...";

    loadImage(file, (img) => {
        if (side === 'front') {
            frontImg = img;
            frontRotation = 0;
            frontCrop = null; // Reset crop on upload
            elements.frontPreviewImg.src = img.src;
            elements.frontPlaceholder.classList.add('hidden');
            elements.frontPreviewCont.classList.remove('hidden');
        } else {
            backImg = img;
            backRotation = 0;
            backCrop = null; // Reset crop on upload
            elements.backPreviewImg.src = img.src;
            elements.backPlaceholder.classList.add('hidden');
            elements.backPreviewCont.classList.remove('hidden');
        }
        label.textContent = originalText;
        renderMainCanvas();
    });
}

function loadImage(file, callback) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function() {
        callback(img);
        URL.revokeObjectURL(url); // clean up memory
    };
    img.onerror = function() {
        alert("Error loading image. Please try another file.");
        URL.revokeObjectURL(url);
    };
    img.src = url;
}

// Remove Loaded Image
function removeImage(side) {
    if (side === 'front') {
        frontImg = null;
        frontRotation = 0;
        frontCrop = null;
        elements.frontInput.value = '';
        elements.frontPreviewImg.src = '';
        elements.frontPreviewCont.classList.add('hidden');
        elements.frontPlaceholder.classList.remove('hidden');
    } else {
        backImg = null;
        backRotation = 0;
        backCrop = null;
        elements.backInput.value = '';
        elements.backPreviewImg.src = '';
        elements.backPreviewCont.classList.add('hidden');
        elements.backPlaceholder.classList.remove('hidden');
    }
    renderMainCanvas();
}

// ----------------------------------------------------
// UI Event Handlers
// ----------------------------------------------------
function setupEventListeners() {
    // PDF Layout Mode Toggles
    elements.modeMultipage.addEventListener('click', () => {
        elements.modeMultipage.classList.add('active');
        elements.modeCombine.classList.remove('active');
        elements.layoutDirectionRow.style.display = 'none';
        elements.layoutSpacingGrid.style.display = 'none';
        currentLayoutMode = 'multipage';
        renderMainCanvas();
    });
    elements.modeCombine.addEventListener('click', () => {
        elements.modeCombine.classList.add('active');
        elements.modeMultipage.classList.remove('active');
        elements.layoutDirectionRow.style.display = 'block';
        elements.layoutSpacingGrid.style.display = 'grid';
        currentLayoutMode = 'combine';
        renderMainCanvas();
    });

    // Rotation buttons
    elements.btnRotateFront.addEventListener('click', () => {
        frontRotation = (frontRotation + 90) % 360;
        renderMainCanvas();
    });
    elements.btnRotateBack.addEventListener('click', () => {
        backRotation = (backRotation + 90) % 360;
        renderMainCanvas();
    });

    // Remove buttons
    elements.btnRemoveFront.addEventListener('click', () => removeImage('front'));
    elements.btnRemoveBack.addEventListener('click', () => removeImage('back'));

    // Crop Triggers
    elements.btnCropFront.addEventListener('click', () => {
        if (frontImg) initCropper('front');
    });
    elements.btnCropBack.addEventListener('click', () => {
        if (backImg) initCropper('back');
    });

    // Crop Modal controls
    elements.btnCloseCropModal.addEventListener('click', closeCropModal);
    elements.btnCropCancel.addEventListener('click', closeCropModal);
    elements.btnCropApply.addEventListener('click', applyCrop);
    elements.btnCropReset.addEventListener('click', resetCropBox);

    elements.ratioBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            setCropPreset(btn.dataset.ratio);
        });
    });

    // Cropper canvas mouse events
    elements.cropperCanvas.addEventListener('mousedown', (e) => {
        handleCropStart(e.clientX, e.clientY);
    });
    elements.cropperCanvas.addEventListener('mousemove', (e) => {
        handleCropMove(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
        isDraggingCrop = false;
        cropDragMode = null;
    });

    // Cropper canvas touch events (responsive mobile/tablet support)
    elements.cropperCanvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            handleCropStart(e.touches[0].clientX, e.touches[0].clientY);
            e.preventDefault();
        }
    });
    elements.cropperCanvas.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1) {
            handleCropMove(e.touches[0].clientX, e.touches[0].clientY);
            e.preventDefault();
        }
    });
    window.addEventListener('touchend', () => {
        isDraggingCrop = false;
        cropDragMode = null;
    });

    // Intelligent Filters
    elements.filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderMainCanvas();
        });
    });

    // Layout buttons
    elements.layoutVertical.addEventListener('click', () => {
        elements.layoutVertical.classList.add('active');
        elements.layoutHorizontal.classList.remove('active');
        currentLayout = 'vertical';
        renderMainCanvas();
    });
    elements.layoutHorizontal.addEventListener('click', () => {
        elements.layoutHorizontal.classList.add('active');
        elements.layoutVertical.classList.remove('active');
        currentLayout = 'horizontal';
        renderMainCanvas();
    });

    // Spacing & Margin Sliders
    elements.spacingSlider.addEventListener('input', (e) => {
        elements.spacingVal.textContent = e.target.value + 'px';
        renderMainCanvas();
    });
    elements.marginSlider.addEventListener('input', (e) => {
        elements.marginVal.textContent = e.target.value + 'px';
        renderMainCanvas();
    });

    // Card Type Selector
    elements.docTypeSelect.addEventListener('change', () => {
        renderMainCanvas();
    });

    // Compression size limit input
    elements.sizeLimitSelect.addEventListener('change', (e) => {
        if (e.target.value === 'custom') {
            elements.sizeLimitInput.classList.remove('hidden');
            elements.customSizeUnit.classList.remove('hidden');
            elements.sizeLimitInput.focus();
        } else {
            elements.sizeLimitInput.classList.add('hidden');
            elements.customSizeUnit.classList.add('hidden');
            elements.sizeLimitInput.value = e.target.value;
            updateSizeLimit();
        }
    });

    elements.sizeLimitInput.addEventListener('input', updateSizeLimit);

    function updateSizeLimit() {
        let val = parseInt(elements.sizeLimitInput.value) || 200;
        if (val < 10) val = 10;
        elements.sizeTargetDisplay.textContent = val + ' KB';
        if (frontImg || backImg) {
            optimizeAndRender();
        }
    }

    // Download Button
    elements.btnDownload.addEventListener('click', () => {
        if (!optimizedPDFBlob || elements.btnDownload.classList.contains('disabled')) return;
        downloadPDF();
    });

    // Reset workspace
    elements.btnReset.addEventListener('click', () => {
        resetWorkspace();
    });
}

// ----------------------------------------------------
// Image Processing & Rendering Pipeline Helpers
// ----------------------------------------------------
function scaleCanvas(canvas, scale) {
    if (scale === 1.0) return canvas;
    const renderCanvas = document.createElement('canvas');
    renderCanvas.width = Math.round(canvas.width * scale);
    renderCanvas.height = Math.round(canvas.height * scale);
    const ctx = renderCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, renderCanvas.width, renderCanvas.height);
    ctx.drawImage(canvas, 0, 0, renderCanvas.width, renderCanvas.height);
    return renderCanvas;
}

function processImage(img, angle, filterType, crop) {
    const tempCanvas = document.createElement('canvas');
    
    // Determine canvas base width and height (from crop bounds, or original natural bounds)
    const baseW = crop ? crop.w : img.naturalWidth;
    const baseH = crop ? crop.h : img.naturalHeight;
    
    // Swap width/height if rotated 90 or 270 degrees
    if (angle === 90 || angle === 270) {
        tempCanvas.width = baseH;
        tempCanvas.height = baseW;
    } else {
        tempCanvas.width = baseW;
        tempCanvas.height = baseH;
    }

    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.fillStyle = '#ffffff';
    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
    
    // Apply Rotation
    tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
    tempCtx.rotate((angle * Math.PI) / 180);
    
    // Draw original image, cropping if coordinates are present
    if (crop) {
        tempCtx.drawImage(
            img, 
            crop.x, crop.y, crop.w, crop.h, 
            -baseW / 2, -baseH / 2, baseW, baseH
        );
    } else {
        tempCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    }

    // Apply Filter
    if (filterType !== 'original') {
        const imgData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const data = imgData.data;

        if (filterType === 'grayscale') {
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i+1];
                const b = data[i+2];
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                data[i] = gray;
                data[i+1] = gray;
                data[i+2] = gray;
            }
        } else if (filterType === 'scan') {
            // Intelligent Document Scan Filter
            // Boosting contrast and brightness cleans gray background margins
            const contrast = 1.35;
            const brightness = 15;
            for (let i = 0; i < data.length; i += 4) {
                for (let j = 0; j < 3; j++) {
                    let val = data[i + j];
                    val = (val - 128) * contrast + 128 + brightness;
                    data[i + j] = Math.min(255, Math.max(0, val));
                }
            }
        } else if (filterType === 'high-contrast') {
            // High-Contrast Mono Text Filter (Binary)
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i+1];
                const b = data[i+2];
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                const bw = gray > 130 ? 255 : 0;
                data[i] = bw;
                data[i+1] = bw;
                data[i+2] = bw;
            }
        }
        tempCtx.putImageData(imgData, 0, 0);
    }

    return tempCanvas;
}

function getFitDimensions(srcWidth, srcHeight, maxWidth, maxHeight) {
    const srcRatio = srcWidth / srcHeight;
    const targetRatio = maxWidth / maxHeight;
    let width = maxWidth;
    let height = maxHeight;

    if (srcRatio > targetRatio) {
        height = maxWidth / srcRatio;
    } else {
        width = maxHeight * srcRatio;
    }

    return { width, height };
}

function drawCard(ctx, tempCanvas, x, y, maxW, maxH) {
    const fit = getFitDimensions(tempCanvas.width, tempCanvas.height, maxW, maxH);
    const drawX = x + (maxW - fit.width) / 2;
    const drawY = y + (maxH - fit.height) / 2;

    ctx.drawImage(tempCanvas, drawX, drawY, fit.width, fit.height);
    
    // Draw subtle border around cards
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(drawX, drawY, fit.width, fit.height);
}

// Render one specific page canvas at full-page bounds
function renderSinglePageCanvas(canvas, side, isLandscape) {
    const ctx = canvas.getContext('2d');
    canvas.width = isLandscape ? 1754 : 1240;
    canvas.height = isLandscape ? 1240 : 1754;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const margin = parseInt(elements.marginSlider.value) || 40;
    const docType = elements.docTypeSelect.value;
    
    const img = side === 'front' ? frontImg : backImg;
    const crop = side === 'front' ? frontCrop : backCrop;
    const rotation = side === 'front' ? frontRotation : backRotation;

    if (!img) return;

    let maxW, maxH;
    if (docType === 'id-card') {
        maxW = 505;
        maxH = 319;
    } else if (docType === 'passport') {
        maxW = 738;
        maxH = 520;
    } else {
        maxW = canvas.width - 2 * margin;
        maxH = canvas.height - 2 * margin;
    }

    const tempImg = processImage(img, rotation, currentFilter, crop);
    const x = (canvas.width - maxW) / 2;
    const y = (canvas.height - maxH) / 2;
    drawCard(ctx, tempImg, x, y, maxW, maxH);
}

// Render combined pages vertically or horizontally on a single canvas
function renderCombinedCanvas(canvas, isLandscape) {
    const ctx = canvas.getContext('2d');
    canvas.width = isLandscape ? 1754 : 1240;
    canvas.height = isLandscape ? 1240 : 1754;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const margin = parseInt(elements.marginSlider.value) || 40;
    const spacing = parseInt(elements.spacingSlider.value) || 30;
    const docType = elements.docTypeSelect.value;

    const hasFront = !!frontImg;
    const hasBack = !!backImg;

    let maxW, maxH;
    if (docType === 'id-card') {
        maxW = 505;
        maxH = 319;
    } else if (docType === 'passport') {
        maxW = 738;
        maxH = 520;
    } else {
        if (!isLandscape) {
            maxW = canvas.width - 2 * margin;
            maxH = (canvas.height - 2 * margin - (hasFront && hasBack ? spacing : 0)) / (hasFront && hasBack ? 2 : 1);
        } else {
            maxW = (canvas.width - 2 * margin - (hasFront && hasBack ? spacing : 0)) / (hasFront && hasBack ? 2 : 1);
            maxH = canvas.height - 2 * margin;
        }
    }

    if (hasFront) {
        const tempFront = processImage(frontImg, frontRotation, currentFilter, frontCrop);
        let x, y;
        if (!isLandscape) {
            x = (canvas.width - maxW) / 2;
            y = margin;
        } else {
            x = margin;
            y = (canvas.height - maxH) / 2;
        }
        drawCard(ctx, tempFront, x, y, maxW, maxH);
    }

    if (hasBack) {
        const tempBack = processImage(backImg, backRotation, currentFilter, backCrop);
        let x, y;
        if (!isLandscape) {
            x = (canvas.width - maxW) / 2;
            y = hasFront ? (margin + maxH + spacing) : margin;
        } else {
            x = hasFront ? (margin + maxW + spacing) : margin;
            y = (canvas.height - maxH) / 2;
        }
        drawCard(ctx, tempBack, x, y, maxW, maxH);
    }
}

// ----------------------------------------------------
// Main Render Management
// ----------------------------------------------------
function renderMainCanvas() {
    const container = elements.viewport.querySelector('#canvas-container');
    
    // Empty State Check
    if (!frontImg && !backImg) {
        elements.emptyState.classList.remove('hidden');
        elements.mainCanvas.classList.add('hidden');
        container.innerHTML = '';
        container.appendChild(elements.emptyState);
        container.appendChild(elements.mainCanvas);
        
        elements.btnDownload.classList.add('disabled');
        elements.btnDownload.setAttribute('disabled', 'true');
        elements.sizeDisplay.textContent = '-- KB';
        elements.sizeProgress.style.width = '0%';
        elements.engineStatus.textContent = 'Waiting for files...';
        optimizedPDFBlob = null;
        return;
    }

    elements.emptyState.classList.add('hidden');
    elements.viewport.classList.add('processing');

    const isLandscape = currentLayout === 'horizontal';
    const hasFront = !!frontImg;
    const hasBack = !!backImg;

    if (currentLayoutMode === 'multipage' && hasFront && hasBack) {
        // Multi-page separate view
        elements.mainCanvas.classList.add('hidden');
        container.innerHTML = '';
        
        // Render Page 1 (Front)
        const canvas1 = document.createElement('canvas');
        renderSinglePageCanvas(canvas1, 'front', isLandscape);
        const wrapper1 = document.createElement('div');
        wrapper1.className = 'page-preview-wrapper';
        wrapper1.innerHTML = '<span class="page-badge">Page 1 (Front)</span>';
        wrapper1.appendChild(canvas1);
        
        // Render Page 2 (Back)
        const canvas2 = document.createElement('canvas');
        renderSinglePageCanvas(canvas2, 'back', isLandscape);
        const wrapper2 = document.createElement('div');
        wrapper2.className = 'page-preview-wrapper';
        wrapper2.innerHTML = '<span class="page-badge">Page 2 (Back)</span>';
        wrapper2.appendChild(canvas2);
        
        container.appendChild(wrapper1);
        container.appendChild(wrapper2);
    } else {
        // Single page combined view (or only one image uploaded)
        elements.mainCanvas.classList.remove('hidden');
        container.innerHTML = '';
        container.appendChild(elements.mainCanvas);
        
        renderCombinedCanvas(elements.mainCanvas, isLandscape);
    }

    elements.viewport.classList.remove('processing');
    
    // Trigger PDF rendering & size optimization
    optimizeAndRender();
}

// ----------------------------------------------------
// Crop Modal Engine
// ----------------------------------------------------
function initCropper(side) {
    cropSide = side;
    cropImage = side === 'front' ? frontImg : backImg;
    
    if (!cropImage) return;
    
    activeCropPreset = 'free';
    elements.ratioBtns.forEach(b => {
        if (b.dataset.ratio === 'free') b.classList.add('active');
        else b.classList.remove('active');
    });

    elements.cropModal.classList.remove('hidden');

    // Resize cropper canvas to match container size
    const container = elements.cropperCanvas.parentElement;
    elements.cropperCanvas.width = container.clientWidth || 600;
    elements.cropperCanvas.height = 380;

    const imgW = cropImage.naturalWidth;
    const imgH = cropImage.naturalHeight;
    const canvasW = elements.cropperCanvas.width;
    const canvasH = elements.cropperCanvas.height;

    // Scale original image to fit canvas comfortably
    cropperImageScale = Math.min(canvasW / imgW, canvasH / imgH) * 0.95;
    const fitW = imgW * cropperImageScale;
    const fitH = imgH * cropperImageScale;
    cropperOffsetX = (canvasW - fitW) / 2;
    cropperOffsetY = (canvasH - fitH) / 2;

    const existingCrop = side === 'front' ? frontCrop : backCrop;
    if (existingCrop) {
        // Map natural image crop bounds back to cropper canvas coordinates
        cropRect.x = cropperOffsetX + existingCrop.x * cropperImageScale;
        cropRect.y = cropperOffsetY + existingCrop.y * cropperImageScale;
        cropRect.w = existingCrop.w * cropperImageScale;
        cropRect.h = existingCrop.h * cropperImageScale;
    } else {
        // Cover 90% of image by default
        cropRect.w = fitW * 0.9;
        cropRect.h = fitH * 0.9;
        cropRect.x = cropperOffsetX + (fitW - cropRect.w) / 2;
        cropRect.y = cropperOffsetY + (fitH - cropRect.h) / 2;
    }

    drawCropper();
}

function drawCropper() {
    const canvas = elements.cropperCanvas;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark grey canvas backdrop
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw full natural image
    const fitW = cropImage.naturalWidth * cropperImageScale;
    const fitH = cropImage.naturalHeight * cropperImageScale;
    ctx.drawImage(cropImage, cropperOffsetX, cropperOffsetY, fitW, fitH);

    // Semi-transparent overlay mask for unselected parts
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, canvas.width, cropRect.y); // top
    ctx.fillRect(0, cropRect.y + cropRect.h, canvas.width, canvas.height - (cropRect.y + cropRect.h)); // bottom
    ctx.fillRect(0, cropRect.y, cropRect.x, cropRect.h); // left
    ctx.fillRect(cropRect.x + cropRect.w, cropRect.y, canvas.width - (cropRect.x + cropRect.w), cropRect.h); // right

    // Glowing crop boundaries
    ctx.strokeStyle = '#00f2fe';
    ctx.lineWidth = 2;
    ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);

    // Rule of thirds lines inside crop box
    ctx.strokeStyle = 'rgba(0, 242, 254, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // vertical
    ctx.moveTo(cropRect.x + cropRect.w / 3, cropRect.y);
    ctx.lineTo(cropRect.x + cropRect.w / 3, cropRect.y + cropRect.h);
    ctx.moveTo(cropRect.x + (2 * cropRect.w) / 3, cropRect.y);
    ctx.lineTo(cropRect.x + (2 * cropRect.w) / 3, cropRect.y + cropRect.h);
    // horizontal
    ctx.moveTo(cropRect.x, cropRect.y + cropRect.h / 3);
    ctx.lineTo(cropRect.x + cropRect.w, cropRect.y + cropRect.h / 3);
    ctx.moveTo(cropRect.x, cropRect.y + (2 * cropRect.h) / 3);
    ctx.lineTo(cropRect.x + cropRect.w, cropRect.y + (2 * cropRect.h) / 3);
    ctx.stroke();

    // Corner handle nodes
    ctx.fillStyle = '#00f2fe';
    const handles = [
        { x: cropRect.x, y: cropRect.y }, // nw
        { x: cropRect.x + cropRect.w, y: cropRect.y }, // ne
        { x: cropRect.x + cropRect.w, y: cropRect.y + cropRect.h }, // se
        { x: cropRect.x, y: cropRect.y + cropRect.h } // sw
    ];
    handles.forEach(h => {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    });
}

function handleCropStart(clientX, clientY) {
    const rect = elements.cropperCanvas.getBoundingClientRect();
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const handles = [
        { name: 'resize-nw', x: cropRect.x, y: cropRect.y },
        { name: 'resize-ne', x: cropRect.x + cropRect.w, y: cropRect.y },
        { name: 'resize-se', x: cropRect.x + cropRect.w, y: cropRect.y + cropRect.h },
        { name: 'resize-sw', x: cropRect.x, y: cropRect.y + cropRect.h }
    ];

    let clickedHandle = null;
    const clickThreshold = 18; // generous touch/mouse padding

    for (let h of handles) {
        const dist = Math.hypot(mouseX - h.x, mouseY - h.y);
        if (dist <= clickThreshold) {
            clickedHandle = h.name;
            break;
        }
    }

    if (clickedHandle) {
        isDraggingCrop = true;
        cropDragMode = clickedHandle;
        dragStart = { x: mouseX, y: mouseY };
        initialRect = { ...cropRect };
    } else if (
        mouseX >= cropRect.x &&
        mouseX <= cropRect.x + cropRect.w &&
        mouseY >= cropRect.y &&
        mouseY <= cropRect.y + cropRect.h
    ) {
        isDraggingCrop = true;
        cropDragMode = 'move';
        dragStart = { x: mouseX, y: mouseY };
        initialRect = { ...cropRect };
    }
}

function handleCropMove(clientX, clientY) {
    if (!isDraggingCrop || !cropDragMode) return;

    const rect = elements.cropperCanvas.getBoundingClientRect();
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const dx = mouseX - dragStart.x;
    const dy = mouseY - dragStart.y;

    const fitW = cropImage.naturalWidth * cropperImageScale;
    const fitH = cropImage.naturalHeight * cropperImageScale;
    const minSize = 25;

    if (cropDragMode === 'move') {
        let newX = initialRect.x + dx;
        let newY = initialRect.y + dy;

        newX = Math.max(cropperOffsetX, Math.min(cropperOffsetX + fitW - cropRect.w, newX));
        newY = Math.max(cropperOffsetY, Math.min(cropperOffsetY + fitH - cropRect.h, newY));

        cropRect.x = newX;
        cropRect.y = newY;
    } else {
        let newX = cropRect.x;
        let newY = cropRect.y;
        let newW = cropRect.w;
        let newH = cropRect.h;

        const aspect = getTargetAspectRatio();

        if (cropDragMode === 'resize-se') {
            newW = initialRect.w + dx;
            newH = initialRect.h + dy;

            newW = Math.max(minSize, Math.min(cropperOffsetX + fitW - initialRect.x, newW));
            newH = Math.max(minSize, Math.min(cropperOffsetY + fitH - initialRect.y, newH));

            if (aspect) {
                if (newW / aspect > newH) newW = newH * aspect;
                else newH = newW / aspect;
            }
        } else if (cropDragMode === 'resize-sw') {
            newW = initialRect.w - dx;
            newX = initialRect.x + dx;
            newH = initialRect.h + dy;

            if (newX < cropperOffsetX) {
                newW = initialRect.x + initialRect.w - cropperOffsetX;
                newX = cropperOffsetX;
            }
            newW = Math.max(minSize, newW);
            newH = Math.max(minSize, Math.min(cropperOffsetY + fitH - initialRect.y, newH));

            if (aspect) {
                if (newW / aspect > newH) {
                    const diff = newW - newH * aspect;
                    newW = newH * aspect;
                    newX += diff;
                } else {
                    newH = newW / aspect;
                }
            }
        } else if (cropDragMode === 'resize-ne') {
            newW = initialRect.w + dx;
            newH = initialRect.h - dy;
            newY = initialRect.y + dy;

            if (newY < cropperOffsetY) {
                newH = initialRect.y + initialRect.h - cropperOffsetY;
                newY = cropperOffsetY;
            }
            newW = Math.max(minSize, Math.min(cropperOffsetX + fitW - initialRect.x, newW));
            newH = Math.max(minSize, newH);

            if (aspect) {
                if (newW / aspect > newH) newW = newH * aspect;
                else {
                    const diff = newH - newW / aspect;
                    newH = newW / aspect;
                    newY += diff;
                }
            }
        } else if (cropDragMode === 'resize-nw') {
            newW = initialRect.w - dx;
            newX = initialRect.x + dx;
            newH = initialRect.h - dy;
            newY = initialRect.y + dy;

            if (newX < cropperOffsetX) {
                newW = initialRect.x + initialRect.w - cropperOffsetX;
                newX = cropperOffsetX;
            }
            if (newY < cropperOffsetY) {
                newH = initialRect.y + initialRect.h - cropperOffsetY;
                newY = cropperOffsetY;
            }
            newW = Math.max(minSize, newW);
            newH = Math.max(minSize, newH);

            if (aspect) {
                if (newW / aspect > newH) {
                    const diff = newW - newH * aspect;
                    newW = newH * aspect;
                    newX += diff;
                } else {
                    const diff = newH - newW / aspect;
                    newH = newW / aspect;
                    newY += diff;
                }
            }
        }

        cropRect.x = newX;
        cropRect.y = newY;
        cropRect.w = newW;
        cropRect.h = newH;
    }

    drawCropper();
}

function getTargetAspectRatio() {
    if (activeCropPreset === '1-1') return 1.0;
    if (activeCropPreset === 'id-card') return 3 / 2;
    if (activeCropPreset === 'a4') return 1 / 1.414;
    return null;
}

function setCropPreset(preset) {
    activeCropPreset = preset;
    elements.ratioBtns.forEach(btn => {
        if (btn.dataset.ratio === preset) btn.classList.add('active');
        else btn.classList.remove('active');
    });

    const aspect = getTargetAspectRatio();
    if (aspect) {
        let newW = cropRect.w;
        let newH = cropRect.w / aspect;

        const fitW = cropImage.naturalWidth * cropperImageScale;
        const fitH = cropImage.naturalHeight * cropperImageScale;

        if (cropRect.y + newH > cropperOffsetY + fitH) {
            newH = cropRect.h;
            newW = cropRect.h * aspect;
        }
        if (cropRect.x + newW > cropperOffsetX + fitW) {
            newW = cropperOffsetX + fitW - cropRect.x;
            newH = newW / aspect;
        }

        cropRect.w = Math.max(20, newW);
        cropRect.h = Math.max(20, newH);
    }
    drawCropper();
}

function applyCrop() {
    // Map cropper canvas crop bounding box coordinates back to natural image scale
    const bounds = {
        x: Math.round((cropRect.x - cropperOffsetX) / cropperImageScale),
        y: Math.round((cropRect.y - cropperOffsetY) / cropperImageScale),
        w: Math.round(cropRect.w / cropperImageScale),
        h: Math.round(cropRect.h / cropperImageScale)
    };

    // Edge boundary checks
    bounds.x = Math.max(0, Math.min(cropImage.naturalWidth, bounds.x));
    bounds.y = Math.max(0, Math.min(cropImage.naturalHeight, bounds.y));
    bounds.w = Math.max(10, Math.min(cropImage.naturalWidth - bounds.x, bounds.w));
    bounds.h = Math.max(10, Math.min(cropImage.naturalHeight - bounds.y, bounds.h));

    if (cropSide === 'front') {
        frontCrop = bounds;
    } else {
        backCrop = bounds;
    }

    closeCropModal();
    renderMainCanvas();
}

function resetCropBox() {
    const fitW = cropImage.naturalWidth * cropperImageScale;
    const fitH = cropImage.naturalHeight * cropperImageScale;

    cropRect.x = cropperOffsetX;
    cropRect.y = cropperOffsetY;
    cropRect.w = fitW;
    cropRect.h = fitH;

    drawCropper();
}

function closeCropModal() {
    elements.cropModal.classList.add('hidden');
    cropSide = null;
    cropImage = null;
}

// ----------------------------------------------------
// Local Phone Sync - PC Workspace
// ----------------------------------------------------
async function initPCSync() {
    try {
        const response = await fetch(`${SERVER_URL}/api/server-info`);
        if (!response.ok) throw new Error("Failed to get server info.");
        
        const info = await response.json();
        const syncUrlVal = `http://${info.ip}:${info.port}`;

        elements.syncUrl.href = syncUrlVal;
        elements.syncUrl.textContent = syncUrlVal;
        
        // Generate QR code pointing to sync url
        elements.syncQrCode.src = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(syncUrlVal)}`;
        
        // Start polling bucket files
        pollSyncedFiles();
        syncPollInterval = setInterval(pollSyncedFiles, 2500);
    } catch (err) {
        console.error("[Sync Engine] Error starting PC Sync:", err);
        elements.syncUrl.textContent = "Error loading server info.";
    }
}

async function pollSyncedFiles() {
    try {
        const response = await fetch(`${SERVER_URL}/api/bucket-files`);
        if (!response.ok) throw new Error("Failed to fetch bucket files.");
        
        const files = await response.json();
        renderSyncedFileList(files);
    } catch (err) {
        console.error("[Sync Engine] Error polling bucket files:", err);
    }
}

function renderSyncedFileList(files) {
    const list = elements.syncedFilesList;
    list.innerHTML = '';

    if (!files || files.length === 0) {
        list.innerHTML = '<div class="no-files-text">No synced files. Send some from your phone!</div>';
        return;
    }

    files.forEach(file => {
        const item = document.createElement('div');
        item.className = 'synced-file-item';
        
        const sizeKB = Math.round(file.size / 1024);
        // Clean timestamp prefix for display
        const displayLabel = file.name.substring(file.name.indexOf('-') + 1);

        item.innerHTML = `
            <div class="file-meta-info">
                <span class="file-meta-name" title="${displayLabel}">${displayLabel}</span>
                <span class="file-meta-size">${sizeKB} KB</span>
            </div>
            <div class="file-actions">
                <button class="btn-file-use" data-action="use-front" data-file="${file.name}">Front</button>
                <button class="btn-file-use" data-action="use-back" data-file="${file.name}">Back</button>
                <button class="btn-file-delete" data-action="delete" data-file="${file.name}">
                    <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
                </button>
            </div>
        `;
        list.appendChild(item);
    });

    list.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            const fileName = btn.dataset.file;

            if (action === 'use-front') useSyncedFile(fileName, 'front');
            else if (action === 'use-back') useSyncedFile(fileName, 'back');
            else if (action === 'delete') deleteSyncedFile(fileName);
        });
    });

    lucide.createIcons();
}

async function useSyncedFile(fileName, side) {
    try {
        const fileUrl = `${SERVER_URL}/api/bucket-files/view/${fileName}`;
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error("Failed to fetch synced file.");

        const blob = await response.blob();
        const displayLabel = fileName.substring(fileName.indexOf('-') + 1);
        const file = new File([blob], displayLabel, { type: blob.type });

        handleFiles([file], side);
    } catch (err) {
        console.error("[Sync Engine] Error loading file:", err);
        alert("Error loading synced file.");
    }
}

async function deleteSyncedFile(fileName) {
    if (!confirm("Are you sure you want to delete this synced document?")) return;
    try {
        const response = await fetch(`${SERVER_URL}/api/bucket-files/${fileName}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error("Failed to delete file.");
        
        pollSyncedFiles();
    } catch (err) {
        console.error("[Sync Engine] Error deleting file:", err);
        alert("Error deleting file.");
    }
}

// ----------------------------------------------------
// Local Phone Sync - Mobile Dashboard
// ----------------------------------------------------
function initMobileSync() {
    elements.btnMobileLogin.addEventListener('click', handleMobileLogin);
    elements.btnMobileLogout.addEventListener('click', handleMobileLogout);
    
    let activeMobileTab = 'photo';
    
    if (elements.tabPhoto) {
        elements.tabPhoto.addEventListener('click', () => switchMobileTab('photo'));
        elements.tabDocument.addEventListener('click', () => switchMobileTab('document'));
    }
    
    function switchMobileTab(tab) {
        activeMobileTab = tab;
        if (tab === 'photo') {
            elements.tabPhoto.classList.add('active');
            elements.tabDocument.classList.remove('active');
            elements.mobilePlaceholderIcon.setAttribute('data-lucide', 'camera');
            elements.mobilePlaceholderLabel.textContent = 'Take Photo / Browse';
            elements.mobilePlaceholderSubtext.textContent = 'Tap to trigger camera';
        } else {
            elements.tabPhoto.classList.remove('active');
            elements.tabDocument.classList.add('active');
            elements.mobilePlaceholderIcon.setAttribute('data-lucide', 'file-text');
            elements.mobilePlaceholderLabel.textContent = 'Select Document';
            elements.mobilePlaceholderSubtext.textContent = 'PDF, DOC, TXT, Excel, etc.';
        }
        lucide.createIcons();
        resetMobileUploadState();
    }
    
    elements.mobileDropzone.addEventListener('click', () => {
        if (activeMobileTab === 'photo') {
            elements.mobileFileInput.click();
        } else {
            if(elements.mobileDocInput) elements.mobileDocInput.click();
        }
    });
    
    elements.mobileFileInput.addEventListener('change', (e) => {
        handleMobileFileSelected(e.target.files, 'photo');
    });
    
    if (elements.mobileDocInput) {
        elements.mobileDocInput.addEventListener('change', (e) => {
            handleMobileFileSelected(e.target.files, 'document');
        });
    }
    
    elements.btnMobileUpload.addEventListener('click', handleMobileUpload);
    
    // Check local storage token
    const token = localStorage.getItem('sync_auth_token');
    if (token === 'local_sync_auth_key_2026') {
        showMobileUploadView();
    } else {
        showMobileLoginView();
    }
}

async function handleMobileLogin() {
    const passcode = elements.mobilePasscode.value.trim();
    elements.loginError.classList.add('hidden');

    try {
        const response = await fetch(`${SERVER_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ passcode })
        });
        
        const result = await response.json();
        if (response.ok && result.success) {
            localStorage.setItem('sync_auth_token', result.token);
            showMobileUploadView();
        } else {
            elements.loginError.textContent = result.error || "Incorrect Passcode.";
            elements.loginError.classList.remove('hidden');
        }
    } catch (err) {
        elements.loginError.textContent = "Server connection error.";
        elements.loginError.classList.remove('hidden');
        console.error(err);
    }
}

function handleMobileLogout() {
    localStorage.removeItem('sync_auth_token');
    showMobileLoginView();
}

function showMobileLoginView() {
    elements.mobileAuthSection.classList.remove('hidden');
    elements.mobileUploadSection.classList.add('hidden');
    elements.mobilePasscode.value = '';
}

function showMobileUploadView() {
    elements.mobileAuthSection.classList.add('hidden');
    elements.mobileUploadSection.classList.remove('hidden');
    resetMobileUploadState();
}

let mobileSelectedFile = null;

function handleMobileFileSelected(files, type = 'photo') {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (type === 'photo' && !file.type.startsWith('image/')) {
        alert("Please select an image file.");
        return;
    }

    mobileSelectedFile = file;

    elements.mobilePreviewCont.classList.remove('hidden');
    if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        elements.mobilePreviewImg.src = url;
        elements.mobilePreviewImg.classList.remove('hidden');
        if (elements.mobilePreviewDoc) elements.mobilePreviewDoc.classList.add('hidden');
    } else {
        elements.mobilePreviewImg.classList.add('hidden');
        if (elements.mobilePreviewDoc) {
            elements.mobilePreviewDoc.classList.remove('hidden');
            elements.mobilePreviewDocName.textContent = file.name;
        }
    }
    
    elements.btnMobileUpload.classList.remove('disabled');
    elements.btnMobileUpload.removeAttribute('disabled');
}

function resetMobileUploadState() {
    mobileSelectedFile = null;
    elements.mobileFileInput.value = '';
    if (elements.mobileDocInput) elements.mobileDocInput.value = '';
    elements.mobilePreviewImg.src = '';
    elements.mobilePreviewCont.classList.add('hidden');
    elements.btnMobileUpload.classList.add('disabled');
    elements.btnMobileUpload.setAttribute('disabled', 'true');
    elements.btnMobileUpload.querySelector('span').textContent = 'Send to PC Workspace';
}

function compressImageFile(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let w = img.width;
                let h = img.height;
                
                // Scale down if exceeding maxDim
                if (w > maxDim || h > maxDim) {
                    if (w > h) {
                        h = Math.round((h * maxDim) / w);
                        w = maxDim;
                    } else {
                        w = Math.round((w * maxDim) / h);
                        h = maxDim;
                    }
                }
                
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                
                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Canvas toBlob failed."));
                    }
                }, 'image/jpeg', quality);
            };
            img.onerror = () => reject(new Error("Image load failed."));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("FileReader failed."));
        reader.readAsDataURL(file);
    });
}

async function handleMobileUpload() {
    if (!mobileSelectedFile) return;

    elements.btnMobileUpload.classList.add('disabled');
    elements.btnMobileUpload.setAttribute('disabled', 'true');
    elements.btnMobileUpload.querySelector('span').textContent = 'Preparing...';

    try {
        let uploadBlob = mobileSelectedFile;
        // Compress client-side if it's an image
        if (mobileSelectedFile.type.startsWith('image/')) {
            elements.btnMobileUpload.querySelector('span').textContent = 'Compressing...';
            uploadBlob = await compressImageFile(mobileSelectedFile, 2048, 0.85);
        }

        const formData = new FormData();
        formData.append('file', uploadBlob, mobileSelectedFile.name);

        let success = false;
        let attempts = 0;
        const maxAttempts = 3;
        let lastError = null;

        while (attempts < maxAttempts && !success) {
            attempts++;
            try {
                if (attempts > 1) {
                    elements.btnMobileUpload.querySelector('span').textContent = `Retrying (${attempts}/${maxAttempts})...`;
                } else {
                    elements.btnMobileUpload.querySelector('span').textContent = 'Sending...';
                }

                const response = await fetch(`${SERVER_URL}/api/upload-bucket`, {
                    method: 'POST',
                    body: formData
                });

                if (response.ok) {
                    success = true;
                    break;
                } else {
                    lastError = new Error(`Server returned status: ${response.status}`);
                }
            } catch (err) {
                lastError = err;
            }

            if (!success && attempts < maxAttempts) {
                // Wait 1.5 seconds before retrying
                await new Promise(r => setTimeout(r, 1500));
            }
        }

        if (success) {
            alert("Document sent to PC workspace successfully!");
            resetMobileUploadState();
        } else {
            throw lastError || new Error("Upload failed after multiple attempts.");
        }
    } catch (err) {
        alert("Failed to send image. Please try again.");
        elements.btnMobileUpload.classList.remove('disabled');
        elements.btnMobileUpload.removeAttribute('disabled');
        elements.btnMobileUpload.querySelector('span').textContent = 'Send to PC Workspace';
        console.error(err);
    }
}

// ----------------------------------------------------
// PDF Generator & Smart Optimizer
// ----------------------------------------------------
async function generatePDFBlob(quality, scale, isLandscape) {
    const { jsPDF } = window.jspdf;
    
    const doc = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4'
    });
    
    const w = isLandscape ? 297 : 210;
    const h = isLandscape ? 210 : 297;
    
    const hasFront = !!frontImg;
    const hasBack = !!backImg;
    
    if (currentLayoutMode === 'multipage' && hasFront && hasBack) {
        // Render Page 1 (Front)
        const canvas1 = document.createElement('canvas');
        renderSinglePageCanvas(canvas1, 'front', isLandscape);
        const scaled1 = scaleCanvas(canvas1, scale);
        const imgData1 = scaled1.toDataURL('image/jpeg', quality);
        doc.addImage(imgData1, 'JPEG', 0, 0, w, h);
        
        // Render Page 2 (Back)
        doc.addPage();
        const canvas2 = document.createElement('canvas');
        renderSinglePageCanvas(canvas2, 'back', isLandscape);
        const scaled2 = scaleCanvas(canvas2, scale);
        const imgData2 = scaled2.toDataURL('image/jpeg', quality);
        doc.addImage(imgData2, 'JPEG', 0, 0, w, h);
    } else {
        // Combined single page PDF
        const canvas = document.createElement('canvas');
        renderCombinedCanvas(canvas, isLandscape);
        const scaled = scaleCanvas(canvas, scale);
        const imgData = scaled.toDataURL('image/jpeg', quality);
        doc.addImage(imgData, 'JPEG', 0, 0, w, h);
    }
    
    return doc.output('blob');
}

async function optimizeAndRender() {
    if (isOptimizing) return;
    isOptimizing = true;

    const sizeLimitVal = parseInt(elements.sizeLimitInput.value) || 200;
    const targetMaxBytes = sizeLimitVal * 1024;
    
    elements.aiPulse.classList.remove('hidden');
    elements.engineStatus.textContent = "AI engine optimizing PDF...";
    
    let bestBlob = null;
    let bestQuality = 0.85;
    let bestScale = 1.0;
    
    const isLandscape = currentLayout === 'horizontal';
    
    // Step 1: Binary search on JPEG quality at full scale (1.0)
    let minQ = 0.25;
    let maxQ = 0.95;
    
    for (let step = 0; step < 6; step++) {
        let q = (minQ + maxQ) / 2;
        let blob = await generatePDFBlob(q, 1.0, isLandscape);
        if (blob.size <= targetMaxBytes) {
            bestBlob = blob;
            bestQuality = q;
            bestScale = 1.0;
            minQ = q; // Try to get higher quality
        } else {
            maxQ = q; // Too big, reduce quality
        }
    }
    
    // Step 2: If size is still > targetMaxBytes at Q=0.25, reduce scale
    if (!bestBlob) {
        let minS = 0.35;
        let maxS = 0.95;
        const fallbackQ = 0.35;
        
        for (let step = 0; step < 6; step++) {
            let s = (minS + maxS) / 2;
            let blob = await generatePDFBlob(fallbackQ, s, isLandscape);
            if (blob.size <= targetMaxBytes) {
                bestBlob = blob;
                bestScale = s;
                bestQuality = fallbackQ;
                minS = s; // Try larger scale
            } else {
                maxS = s; // Too big, shrink scale
            }
        }
    }
    
    // Step 3: Absolute worst-case scenario fallback
    if (!bestBlob) {
        bestScale = 0.3;
        bestQuality = 0.15;
        bestBlob = await generatePDFBlob(bestQuality, bestScale, isLandscape);
    }
    
    optimizedPDFBlob = bestBlob;
    
    // Update Indicators
    const sizeKB = Math.round(bestBlob.size / 1024);
    elements.sizeDisplay.textContent = sizeKB + " KB";
    
    const percentage = Math.min(100, (sizeKB / sizeLimitVal) * 100);
    elements.sizeProgress.style.width = percentage + "%";
    
    if (sizeKB <= sizeLimitVal) {
        elements.sizeDisplay.className = "status-val success";
        elements.sizeProgress.className = "progress-bar-fill";
        elements.engineStatus.textContent = `Optimized successfully (Quality: ${Math.round(bestQuality*100)}%, Scale: ${Math.round(bestScale*100)}%)`;
    } else {
        elements.sizeDisplay.className = "status-val warn";
        elements.sizeProgress.className = "progress-bar-fill warning";
        elements.engineStatus.textContent = "Unable to fit strictly under limit.";
    }
    
    elements.aiPulse.classList.add('hidden');
    elements.btnDownload.classList.remove('disabled');
    elements.btnDownload.removeAttribute('disabled');
    
    isOptimizing = false;
}

// Download action
function downloadPDF() {
    if (!optimizedPDFBlob) return;
    
    let filename = elements.outputFilename.value.trim();
    if (!filename) filename = "Optimized_Document";
    if (!filename.toLowerCase().endsWith('.pdf')) filename += '.pdf';
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(optimizedPDFBlob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Reset workspace
function resetWorkspace() {
    removeImage('front');
    removeImage('back');
    currentFilter = 'original';
    currentLayout = 'vertical';
    currentLayoutMode = 'multipage';
    
    elements.filterBtns.forEach(b => b.classList.remove('active'));
    elements.filterBtns[0].classList.add('active');
    
    elements.layoutVertical.classList.add('active');
    elements.layoutHorizontal.classList.remove('active');

    elements.modeMultipage.classList.add('active');
    elements.modeCombine.classList.remove('active');
    elements.layoutDirectionRow.style.display = 'none';
    elements.layoutSpacingGrid.style.display = 'none';
    
    elements.spacingSlider.value = 30;
    elements.spacingVal.textContent = '30px';
    elements.marginSlider.value = 40;
    elements.marginVal.textContent = '40px';
    elements.docTypeSelect.value = 'fit-page';
    
    elements.sizeLimitSelect.value = "200";
    elements.sizeLimitInput.value = 200;
    elements.sizeLimitInput.classList.add('hidden');
    elements.customSizeUnit.classList.add('hidden');
    elements.sizeTargetDisplay.textContent = '200 KB';
    if(elements.outputFilename) elements.outputFilename.value = "Optimized_Document";
    
    renderMainCanvas();
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', init);
