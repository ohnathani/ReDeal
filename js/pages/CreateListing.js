/**
 * ReDeal — Create Listing Page Logic
 * Handles form validation, submission, and saving new listings
 */

import { $, $$, createElement, escapeHtml } from '../utils/dom.js';
import { onReady, delegate } from '../utils/events.js';
import { categories, conditions } from '../data/categories.js';
import { parseProductPrice, products as allProducts } from '../data/products.js';
import { createRemoteListing, fetchRemoteListing, updateRemoteListing } from '../data/listings.js';
import {
  addCreatedProduct,
  getCreatedProductsByUser,
  getNextId,
  updateCreatedProduct,
} from '../data/storage.js';
import { getCurrentUser } from '../data/auth.js';
import { alert as showAlert, confirm as showConfirm } from '../components/Modal.js';
import { requireAuth } from '../utils/auth-guard.js';

const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1200;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

let formDirty = false;
let isSubmitting = false;
let isPreparingImage = false;
let currentUser = null;
let selectedImage = null;
let editingListing = null;
let imageRemoveRequested = false;

/**
 * Initialize the create listing page
 */
async function init() {
  // Require authentication
  currentUser = await requireAuth({
    redirectTo: `create-listing.html${window.location.search}`,
  });
  if (!currentUser) {
    // Redirect handled by requireAuth
    return;
  }

  // Create Listing page initialized

  // Populate category dropdown
  populateCategories();

  // Render condition radio buttons
  renderConditions();

  const editId = new URLSearchParams(window.location.search).get('edit');
  if (editId) {
    try {
      editingListing = await getListingForEditing(editId);
      populateListingForm(editingListing);
    } catch (error) {
      await showAlert({
        title: 'Listing Unavailable',
        message: error.message || 'This listing could not be loaded.',
      });
      window.location.href = 'profile.html#my-listings-section';
      return;
    }
  }

  // Setup form validation
  setupValidation();

  // Setup item photo upload
  setupImageUpload();

  // Setup form submission
  setupSubmission();

  // Setup cancel button
  setupCancel();

  // Setup beforeunload warning
  setupBeforeUnload();
}

async function getListingForEditing(id) {
  const listing = currentUser.isDemo
    ? getCreatedProductsByUser(currentUser.id).find(product => String(product.id) === id)
    : await fetchRemoteListing(id);

  if (!listing || String(listing.sellerId) !== String(currentUser.id)) {
    throw new Error('You can only edit listings in your account.');
  }
  return listing;
}

function populateListingForm(listing) {
  $('#title').value = listing.title;
  $('#price').value = String(parseProductPrice(listing.price));
  $('#category').value = listing.category;
  $('#description').value = listing.description;
  $('#location').value = listing.location || 'Philippines';
  $$('input[name="condition"]').forEach(input => {
    input.checked = input.value === listing.condition;
  });

  const image = listing.image && listing.image !== 'assets/images/placeholder.svg'
    ? listing.image
    : null;
  if (image) {
    $('#image-preview-image').src = image;
    $('#image-preview').hidden = false;
  }

  $('#create-listing-heading').textContent = 'Edit Your Listing';
  $('#submit-btn').textContent = 'Save Changes';
  document.title = 'Edit Listing — ReDeal';
}

/**
 * Populate category select with options from categories.js
 */
function populateCategories() {
  const select = $('#category');
  if (!select) return;

  categories.forEach(cat => {
    if (cat.id !== 'all') {
      const option = createElement('option', { value: cat.id }, cat.name);
      select.appendChild(option);
    }
  });
}

/**
 * Render condition radio buttons
 */
function renderConditions() {
  const group = $('#condition-group');
  if (!group) return;

  conditions.forEach((cond, index) => {
    if (cond.id === 'all') return;

    const id = `condition-${cond.id}`;
    const label = createElement('label', { class: 'radio-label' }, [
      createElement('input', {
        type: 'radio',
        id,
        name: 'condition',
        value: cond.id,
        required: true,
      }),
      createElement('span', {}, cond.name),
    ]);

    group.appendChild(label);
  });
}

/**
 * Validation rules for each field
 */
const validators = {
  title: (value) => {
    const trimmed = value.trim();
    if (!trimmed) return 'Title is required';
    if (trimmed.length < 5) return 'Title must be at least 5 characters';
    if (trimmed.length > 80) return 'Title must be no more than 80 characters';
    return null;
  },
  price: (value) => {
    if (!value || value.trim() === '') return 'Price is required';
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 'Price must be greater than ₱0';
    if (!Number.isInteger(num)) return 'Price must be a whole number';
    return null;
  },
  category: (value) => {
    if (!value) return 'Please select a category';
    return null;
  },
  condition: (value) => {
    if (!value) return 'Please select a condition';
    return null;
  },
  description: (value) => {
    const trimmed = value.trim();
    if (!trimmed) return 'Description is required';
    if (trimmed.length < 20) return 'Description must be at least 20 characters';
    if (trimmed.length > 1000) return 'Description must be no more than 1000 characters';
    return null;
  },
  location: (value) => null, // Optional
  imageFile: (file) => {
    if (!file) return null;
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      return 'Choose a JPEG, PNG, or WebP image.';
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      return 'Image must be 5 MB or smaller.';
    }
    return null;
  },
};

/**
 * Field selectors mapping
 */
const fieldSelectors = {
  title: '#title',
  price: '#price',
  category: '#category',
  condition: 'input[name="condition"]:checked',
  description: '#description',
  location: '#location',
  imageFile: '#listing-image',
};

/**
 * Get field value
 */
function getFieldValue(fieldName) {
  const selector = fieldSelectors[fieldName];
  const el = $(selector);
  if (!el) return '';

  if (fieldName === 'imageFile') {
    return el.files?.[0] || null;
  }

  if (el.type === 'radio') {
    return el.value;
  }
  return el.value;
}

/**
 * Get error element ID for a field (handles the image file input)
 */
function errorIdFor(fieldName) {
  return fieldName === 'imageFile' ? 'image-error' : `${fieldName}-error`;
}

/**
 * Show error for a field
 */
function showError(fieldName, message) {
  const errorId = errorIdFor(fieldName);
  const errorEl = $(`#${errorId}`);
  const inputEl = $(fieldSelectors[fieldName]);

  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  if (inputEl) {
    inputEl.style.borderColor = 'var(--color-error)';
    inputEl.setAttribute('aria-invalid', 'true');
    // aria-describedby already references the error element in the HTML — don't clobber it
  }
}

/**
 * Clear error for a field
 */
function clearError(fieldName) {
  const errorId = errorIdFor(fieldName);
  const errorEl = $(`#${errorId}`);
  const inputEl = $(fieldSelectors[fieldName]);

  if (errorEl) {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  if (inputEl) {
    inputEl.style.borderColor = '';
    inputEl.removeAttribute('aria-invalid');
  }
}

/**
 * Validate a single field
 * @param {string} fieldName
 * @param {boolean} [show] - Update error UI (false = silent check for button state)
 */
function validateField(fieldName, show = false) {
  const value = getFieldValue(fieldName);
  const error = validators[fieldName](value);

  if (error) {
    if (show) showError(fieldName, error);
    return false;
  } else {
    if (show) clearError(fieldName);
    return true;
  }
}

/**
 * Check if all required fields are valid
 * @param {boolean} [show] - Show error UI for invalid fields
 */
function checkFormValidity(show = false) {
  const fieldsToValidate = ['title', 'price', 'category', 'condition', 'description', 'imageFile'];
  return fieldsToValidate.map(field => validateField(field, show)).every(Boolean);
}

/**
 * Update submit button state
 */
function updateSubmitButton() {
  const submitBtn = $('#submit-btn');
  if (!submitBtn) return;

  const isValid = checkFormValidity() && !isSubmitting && !isPreparingImage;
  submitBtn.disabled = !isValid;
  submitBtn.setAttribute('aria-disabled', !isValid);
}

/**
 * Setup real-time validation on input/change
 */
function setupValidation() {
  // Text inputs, textarea, select - validate on input and blur
  const textFields = ['title', 'price', 'category', 'description', 'location'];

  textFields.forEach(fieldName => {
    const selector = fieldSelectors[fieldName];
    if (!selector) return;

    // For select and input elements
    const els = $$(selector);
    els.forEach(el => {
      el.addEventListener('input', () => {
        formDirty = true;
        validateField(fieldName, true);
        updateSubmitButton();
      });

      el.addEventListener('blur', () => {
        validateField(fieldName, true);
        updateSubmitButton();
      });
    });
  });

  // Radio buttons - validate on change
  $$('input[name="condition"]').forEach(radio => {
    radio.addEventListener('change', () => {
      formDirty = true;
      validateField('condition', true);
      updateSubmitButton();
    });
  });

  // Initial validation check
  updateSubmitButton();
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read the selected image.'));
        return;
      }
      resolve(reader.result);
    }, { once: true });
    reader.addEventListener('error', () => {
      reject(reader.error || new Error('Could not read the selected image.'));
    }, { once: true });
    reader.readAsDataURL(blob);
  });
}

async function prepareListingImage(file) {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('Image uploads are not supported in this browser.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the selected image.');

    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.82);
    });
    if (!blob || blob.type !== 'image/webp') {
      throw new Error('This browser could not optimize the image. Try a newer browser.');
    }

    return { blob, dataUrl: await blobToDataUrl(blob) };
  } finally {
    bitmap.close();
  }
}

function clearImagePreview() {
  const preview = $('#image-preview');
  const previewImage = $('#image-preview-image');
  if (preview) preview.hidden = true;
  if (previewImage) previewImage.removeAttribute('src');
}

function setupImageUpload() {
  const input = $('#listing-image');
  const preview = $('#image-preview');
  const previewImage = $('#image-preview-image');
  const removeButton = $('#remove-image-btn');
  if (!input || !preview || !previewImage || !removeButton) return;

  input.addEventListener('change', async () => {
    const file = getFieldValue('imageFile');
    formDirty = true;
    selectedImage = null;
    if (!editingListing || imageRemoveRequested) clearImagePreview();

    if (!file) {
      clearError('imageFile');
      updateSubmitButton();
      return;
    }

    if (!validateField('imageFile', true)) {
      input.value = '';
      updateSubmitButton();
      return;
    }

    isPreparingImage = true;
    input.disabled = true;
    updateSubmitButton();

    try {
      selectedImage = await prepareListingImage(file);
      imageRemoveRequested = false;
      previewImage.src = selectedImage.dataUrl;
      preview.hidden = false;
      clearError('imageFile');
    } catch (error) {
      input.value = '';
      selectedImage = null;
      if (
        editingListing?.image &&
        editingListing.image !== 'assets/images/placeholder.svg' &&
        !imageRemoveRequested
      ) {
        previewImage.src = editingListing.image;
        preview.hidden = false;
      }
      showError(
        'imageFile',
        error.message || 'Could not process this image. Please choose another one.',
      );
    } finally {
      isPreparingImage = false;
      input.disabled = false;
      updateSubmitButton();
    }
  });

  removeButton.addEventListener('click', () => {
    selectedImage = null;
    imageRemoveRequested = Boolean(editingListing);
    input.value = '';
    clearImagePreview();
    clearError('imageFile');
    formDirty = true;
    updateSubmitButton();
  });
}

/**
 * Setup form submission handler
 */
function setupSubmission() {
  const form = $('#create-listing-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (isSubmitting || isPreparingImage) return;

    // Final validation (show errors on submit attempt)
    if (!checkFormValidity(true)) {
      // Focus first invalid field
      const firstInvalid = $$('.form-input[aria-invalid="true"], .form-textarea[aria-invalid="true"], .form-select[aria-invalid="true"]')[0];
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    isSubmitting = true;
    const submitBtn = $('#submit-btn');
    if (submitBtn) {
      submitBtn.classList.add('btn--loading');
      submitBtn.textContent = editingListing ? 'Saving...' : 'Creating...';
      submitBtn.disabled = true;
    }

    try {
      let product;
      const listing = getListingValues();
      if (editingListing && currentUser.isDemo) {
        product = updateCreatedProduct(editingListing.id, currentUser.id, {
          title: listing.title,
          price: `₱${listing.price.toLocaleString()}`,
          category: listing.category,
          condition: listing.condition,
          description: listing.description,
          location: listing.location,
          image: listing.image,
        });
        if (!product) throw new Error('You can only edit listings in your account.');
      } else if (editingListing) {
        const result = await updateRemoteListing({
          ...listing,
          id: editingListing.id,
        });
        product = result.product;
        if (result.cleanupError) {
          await showAlert({
            title: 'Listing Updated',
            message: `Your listing was updated, but its previous photo could not be deleted: ${result.cleanupError}`,
          });
        }
      } else if (currentUser.isDemo) {
        product = buildProductObject();
        addCreatedProduct(product);
      } else {
        product = await createRemoteListing(listing);
      }

      // Redirect to product detail page
      formDirty = false; // Prevent beforeunload warning
      window.location.href = `product.html?id=${product.id}`;
    } catch (error) {
      console.error(`Failed to ${editingListing ? 'update' : 'create'} listing:`, error);
      await showAlert({
        title: editingListing ? 'Could Not Update Listing' : 'Could Not Create Listing',
        message: error.message || 'Could not save your listing. Please try again.',
      });
      isSubmitting = false;
      if (submitBtn) {
        submitBtn.classList.remove('btn--loading');
        submitBtn.textContent = editingListing ? 'Save Changes' : 'Create Listing';
        updateSubmitButton();
      }
    }
  });
}

/**
 * Build product object from form data
 */
function buildProductObject() {
  const { title, price, category, condition, description, location, image } = getListingValues();

  // Generate next ID using storage.getNextId with merged products array
  const nextId = getNextId(allProducts);

  // Generate seller info from current user
  const sellerName = currentUser?.name || 'You';
  const sellerInitials = currentUser?.initials || 'YU';
  const sellerId = currentUser?.id || null;

  return {
    id: nextId,
    title,
    price: `₱${price.toLocaleString()}`,
    category,
    condition,
    timeAgo: 'Just now',
    sellerName,
    sellerInitials,
    sellerId,
    sellerRating: 0,
    sellerReviews: 0,
    image,
    location,
    isFavorite: false,
    createdAt: new Date().toISOString(),
    description,
    defects: [],
  };
}

function getListingValues() {
  return {
    title: getFieldValue('title').trim(),
    price: Number(getFieldValue('price')),
    category: getFieldValue('category'),
    condition: getFieldValue('condition'),
    description: getFieldValue('description').trim(),
    location: getFieldValue('location').trim() || 'Philippines',
    image: selectedImage?.dataUrl || (
      editingListing && !imageRemoveRequested
        ? editingListing.image
        : 'assets/images/placeholder.svg'
    ),
    imageFile: selectedImage?.blob || null,
    removeImage: Boolean(editingListing && imageRemoveRequested && !selectedImage),
  };
}

/**
 * Setup cancel button
 */
function setupCancel() {
  const cancelBtn = $('#cancel-btn');
  if (!cancelBtn) return;

  cancelBtn.addEventListener('click', () => {
    if (formDirty) {
      showConfirm({
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. Are you sure you want to leave?',
        confirmLabel: 'Leave',
        cancelLabel: 'Stay',
        variant: 'secondary',
      }).then(confirmed => {
        if (confirmed) {
          window.location.href = editingListing
            ? 'profile.html#my-listings-section'
            : 'marketplace.html';
        }
      });
    } else {
      window.location.href = editingListing
        ? 'profile.html#my-listings-section'
        : 'marketplace.html';
    }
  });
}

/**
 * Setup beforeunload warning for unsaved changes
 */
function setupBeforeUnload() {
  window.addEventListener('beforeunload', (e) => {
    if (formDirty && !isSubmitting) {
      e.preventDefault();
      e.returnValue = ''; // Standard for Chrome
      return ''; // Standard for Firefox
    }
  });
}

// Initialize on DOM ready
onReady(() => {
  init().catch(async (error) => {
    console.error('Could not initialize listing creation:', error);
    await showAlert({
      title: 'Unable to Create Listing',
      message: error.message || 'Please try again.',
    });
  });
});