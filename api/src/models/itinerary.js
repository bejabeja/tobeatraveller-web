import { formatDateRange, toCalendarDay } from '../utils/date.js';

// On-brand placeholder shown for itineraries without a cover photo, embedded as a
// data URI so it never depends on an external host (the old fallback linked directly
// to an Unsplash photo, which could change or disappear at any time).
const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="ToBeATraveller">
  <rect width="800" height="450" fill="#1E4E55"/>
  <g transform="translate(300,125)">
    <circle cx="100" cy="100" r="100" fill="#B5501B"/>
    <g fill="#FBF4EC">
      <circle cx="92" cy="133.9" r="7.5"/>
      <circle cx="111.8" cy="123.1" r="7.5"/>
      <circle cx="103.6" cy="104.8" r="7.5"/>
      <circle cx="83.8" cy="94.3" r="7.5"/>
      <circle cx="95.5" cy="76.9" r="7.5"/>
      <circle cx="58" cy="140" r="17"/>
    </g>
    <circle cx="138" cy="62" r="21" fill="none" stroke="#FBF4EC" stroke-width="13"/>
  </g>
</svg>`;
const PLACEHOLDER_IMAGE = `data:image/svg+xml;base64,${Buffer.from(PLACEHOLDER_SVG).toString('base64')}`;

// The placeholder is only shown, never stored: a trip saved back with it as its cover
// looked like one with a photo of its own.
export const storedPhotoUrl = (photoUrl) => (photoUrl === PLACEHOLDER_IMAGE ? '' : photoUrl);

export class Itinerary {
    constructor({ id, userId, title, description, location, startDate, endDate, totalDays, createdAt, updatedAt, photoUrl, photoPublicId, photoCredit, budget, numberOfPeople, likesCount, commentsCount, category, currency, isPublic, vehicleType, source, clonedFromItineraryId, moderationHiddenAt }) {
        this.id = id;
        this.userId = userId;
        this.title = title;
        this.description = description;
        this.location = location || {};
        this.startDate = startDate;
        this.endDate = endDate;
        this.totalDays = totalDays;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.photoUrl = photoUrl || this.getPlaceholderImage();
        this.photoPublicId = photoPublicId;
        this.photoCredit = photoCredit ?? null;
        this.budget = budget;
        this.numberOfPeople = numberOfPeople;
        this.likesCount = likesCount;
        this.commentsCount = commentsCount;
        this.category = category?.toLowerCase();
        this.currency = currency;
        this.isPublic = isPublic ?? true;
        this.vehicleType = vehicleType ?? null;
        this.source = source ?? 'itinerary';
        this.clonedFromItineraryId = clonedFromItineraryId ?? null;
        this.moderationHiddenAt = moderationHiddenAt ?? null;
        this.places = [];
        this.images = [];
        this.user = null;
    }

    static fromDb(row) {
        return new Itinerary({
            id: row.id,
            userId: row.user_id,
            title: row.title,
            description: row.description,
            location: {
                name: row.location_name,
                label: row.location_label,
                lat: row.latitude,
                lon: row.longitude,
                countryCode: row.location_country_code ?? null
            },
            startDate: row.start_date,
            endDate: row.end_date,
            totalDays: row.total_days,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            photoUrl: row.photo_url,
            photoPublicId: row.photo_public_id,
            photoCredit: row.photo_credit,
            budget: row.budget,
            numberOfPeople: row.number_of_people,
            likesCount: row.likes_count,
            commentsCount: row.comments_count,
            category: row.category,
            currency: row.currency,
            isPublic: row.is_public,
            vehicleType: row.vehicle_type,
            source: row.source ?? 'itinerary',
            clonedFromItineraryId: row.cloned_from_itinerary_id,
            moderationHiddenAt: row.moderation_hidden_at,
        });
    }

    addPlace(place) {
        this.places.push(place);
    }

    addImage(image) {
        this.images.push(image);
    }

    addUser(user) {
        this.user = user
    }

    toDTO() {
        return {
            id: this.id,
            userId: this.userId,
            title: this.title,
            description: this.description,
            location: this.location,
            places: this.places.map(place => place.toDTO()),
            tripTotalDays: this.totalDays,
            photoUrl: this.photoUrl,
            hasPhoto: this.photoUrl !== PLACEHOLDER_IMAGE,
            photoPublicId: this.photoPublicId,
            photoCredit: this.photoCredit,
            images: this.images,
            budget: this.budget,
            numberOfPeople: this.numberOfPeople,
            likesCount: this.likesCount,
            commentsCount: this.commentsCount,
            category: this.category,
            currency: this.currency,
            isPublic: this.isPublic,
            vehicleType: this.vehicleType,
            source: this.source,
            tripDates: this.startDate ? formatDateRange(this.startDate, this.endDate) : null,
            startDate: toCalendarDay(this.startDate),
            endDate: toCalendarDay(this.endDate),
        };
    }

    toSimpleDTO() {
        return {
            id: this.id,
            title: this.title,
            description: this.description,
            location: this.location,
            tripTotalDays: this.totalDays,
            photoUrl: this.photoUrl,
            category: this.category,
            vehicleType: this.vehicleType,
            likesCount: this.likesCount,
            commentsCount: this.commentsCount,
            user: this.user
        };
    }

    getPlaceholderImage() {
        return PLACEHOLDER_IMAGE;
    }
}
