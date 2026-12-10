export interface WallOfLoveReview {
  id: string;
  quote: string;
  author: string;
  role: string;
  rating: number;
}

/**
 * Testimonials displayed in the Landing Page "Wall of Love" section.
 * Add entries from your student reviews PDF directly here.
 */
export const WALL_OF_LOVE_REVIEWS: WallOfLoveReview[] = [
  {
    id: 'review-1',
    quote:
      'This platform completely changed my trajectory. Filtering by free STEM research programs helped me find and apply to my dream summer lab.',
    author: 'Y.Y.',
    role: "University '28",
    rating: 5,
  },
  {
    id: 'review-2',
    quote:
      'Simple, intuitive, and high yield. Reading real student testimonials saved me dozens of hours of blind research.',
    author: 'A.K.',
    role: 'College Freshman',
    rating: 5,
  },
];
