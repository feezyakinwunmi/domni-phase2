/**
 * Licensed stand-in photography (Unsplash licence: free for commercial use, no
 * attribution required). Swap these for your own event photos any time.
 */
const u = (id: string, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

export const PHOTOS = {
  heroCrowd: u("photo-1501281668745-f7f57925c3b4", 2000),
  authCrowd: u("photo-1470229722913-7c0e2dbbafd3", 1400),
};

export const EVENT_KINDS = [
  { label: "Concerts and shows", photo: u("photo-1470229722913-7c0e2dbbafd3", 1000) },
  { label: "Conferences and summits", photo: u("photo-1505373877841-8d25f7d46678", 800) },
  { label: "Weddings and private parties", photo: u("photo-1519741497674-611481863552", 800) },
  { label: "Festivals and outdoor events", photo: u("photo-1533174072545-7a4b6ad7a6c3", 1400) },
  { label: "Award nights and galas", photo: u("photo-1511795409834-ef04bbd61622", 800) },
  { label: "Worship and community programmes", photo: u("photo-1438232992991-995b7058bbb3", 1000) },
  { label: "Seminars and workshops", photo: u("photo-1540575467063-178a50c2df87", 800) },
  { label: "Campus and school events", photo: u("photo-1517486808906-6ca8b3f04846", 800) },
];
