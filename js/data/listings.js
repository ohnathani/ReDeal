import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

const LISTING_SELECT = 'id, seller_id, seller_name, title, price, category, condition, description, location, image_url, created_at';
const LISTING_IMAGE_BUCKET = 'listing-images';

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
