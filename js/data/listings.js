import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

const LISTING_SELECT = 'id, seller_id, seller_name, title, price, category, condition, description, location, image_url, created_at';
const LISTING_IMAGE_BUCKET = 'listing-images';

function getOwnedListingImagePath(imageUrl, userId) {
  if (!imageUrl) return null;

  let pathname;
  try {
    pathname = new URL(imageUrl).pathname;
  } catch {
    return null;
  }

  const bucketPrefix = `/storage/v1/object/public/${LISTING_IMAGE_BUCKET}/`;
  if (!pathname.startsWith(bucketPrefix)) return null;

  const path = pathname.slice(bucketPrefix.length);
  return path.startsWith(`${userId}/`) ? path : null;
}

function getTimeAgo(timestamp) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function toProduct(listing) {
  const sellerName = listing.seller_name || 'ReDeal Seller';
  const sellerInitials = sellerName
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'RS';

  return {
    id: listing.id,
    title: listing.title,
    price: `₱${Number(listing.price).toLocaleString('en-PH')}`,
    category: listing.category,
    condition: listing.condition,
    timeAgo: getTimeAgo(listing.created_at),
    sellerName,
    sellerInitials,
    sellerId: listing.seller_id,
    sellerRating: 0,
    sellerReviews: 0,
    image: listing.image_url || 'assets/images/placeholder.svg',
    location: listing.location,
    isFavorite: false,
    openToOffers: false,
    likes: 0,
    createdAt: listing.created_at,
    description: listing.description,
    defects: [],
  };
}

export async function fetchRemoteListings() {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await getSupabaseClient()
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Could not load marketplace listings: ${error.message}`);
  return data.map(toProduct);
}

export async function createRemoteListing(listing) {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to create a listing.');

  let imageUrl = null;
  let uploadedImagePath = null;
  if (listing.imageFile) {
    uploadedImagePath = `${authData.user.id}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(LISTING_IMAGE_BUCKET)
      .upload(uploadedImagePath, listing.imageFile, {
        cacheControl: '3600',
        contentType: 'image/webp',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Could not upload listing image: ${uploadError.message}`);
    }

    imageUrl = supabase.storage
      .from(LISTING_IMAGE_BUCKET)
      .getPublicUrl(uploadedImagePath)
      .data.publicUrl;
  }

  const { data, error } = await supabase
    .from('listings')
    .insert({
      seller_id: authData.user.id,
      title: listing.title,
      price: listing.price,
      category: listing.category,
      condition: listing.condition,
      description: listing.description,
      location: listing.location,
      image_url: imageUrl,
    })
    .select(LISTING_SELECT)
    .single();

  if (error) {
    if (uploadedImagePath) {
      const { error: cleanupError } = await supabase.storage
        .from(LISTING_IMAGE_BUCKET)
        .remove([uploadedImagePath]);
      if (cleanupError) {
        throw new Error(
          `Could not create listing: ${error.message}. Uploaded image cleanup failed: ${cleanupError.message}`,
        );
      }
    }
    throw new Error(`Could not create listing: ${error.message}`);
  }

  return toProduct(data);
}

export async function updateRemoteListing(listing) {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to edit a listing.');

  const userId = authData.user.id;
  const { data: existing, error: lookupError } = await supabase
    .from('listings')
    .select('image_url')
    .eq('id', listing.id)
    .eq('seller_id', userId)
    .maybeSingle();

  if (lookupError) throw new Error(`Could not load your listing: ${lookupError.message}`);
  if (!existing) throw new Error('This listing was not found or does not belong to your account.');

  let uploadedImagePath = null;
  let imageUrl = existing.image_url;
  const changes = {
    title: listing.title,
    price: listing.price,
    category: listing.category,
    condition: listing.condition,
    description: listing.description,
    location: listing.location,
  };

  if (listing.imageFile) {
    uploadedImagePath = `${userId}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(LISTING_IMAGE_BUCKET)
      .upload(uploadedImagePath, listing.imageFile, {
        cacheControl: '3600',
        contentType: 'image/webp',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Could not upload listing image: ${uploadError.message}`);
    }

    imageUrl = supabase.storage
      .from(LISTING_IMAGE_BUCKET)
      .getPublicUrl(uploadedImagePath)
      .data.publicUrl;
    changes.image_url = imageUrl;
  } else if (listing.removeImage) {
    imageUrl = null;
    changes.image_url = null;
  }

  const { data, error } = await supabase
    .from('listings')
    .update(changes)
    .eq('id', listing.id)
    .eq('seller_id', userId)
    .select(LISTING_SELECT)
    .maybeSingle();

  if (error || !data) {
    let message = error?.message || 'The listing could not be updated.';
    if (uploadedImagePath) {
      const { error: cleanupError } = await supabase.storage
        .from(LISTING_IMAGE_BUCKET)
        .remove([uploadedImagePath]);
      if (cleanupError) {
        message += ` Uploaded image cleanup failed: ${cleanupError.message}`;
      }
    }
    throw new Error(`Could not update listing: ${message}`);
  }

  let cleanupError = null;
  if (listing.imageFile || listing.removeImage) {
    const oldImagePath = getOwnedListingImagePath(existing.image_url, userId);
    if (oldImagePath && oldImagePath !== uploadedImagePath) {
      const { error: removeError } = await supabase.storage
        .from(LISTING_IMAGE_BUCKET)
        .remove([oldImagePath]);
      if (removeError) cleanupError = removeError.message;
    }
  }

  return { product: toProduct(data), cleanupError };
}

export async function deleteRemoteListing(id) {
  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('You must be signed in to remove a listing.');

  const { data, error } = await supabase
    .from('listings')
    .delete()
    .eq('id', id)
    .eq('seller_id', authData.user.id)
    .select('image_url')
    .maybeSingle();

  if (error) throw new Error(`Could not remove listing: ${error.message}`);
  if (!data) throw new Error('This listing was not found or does not belong to your account.');

  const imagePath = getOwnedListingImagePath(data.image_url, authData.user.id);
  if (!imagePath) return { cleanupError: null };

  const { error: cleanupError } = await supabase.storage
    .from(LISTING_IMAGE_BUCKET)
    .remove([imagePath]);
  return { cleanupError: cleanupError?.message || null };
}

export async function fetchRemoteListing(id) {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await getSupabaseClient()
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Could not load this listing: ${error.message}`);
  return data ? toProduct(data) : null;
}
