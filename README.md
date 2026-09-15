# EDVisa Consultant Pvt. Ltd. — Website

Production-oriented multi-page frontend for **edvisa.in**.

## Pages

| File | Route |
|------|--------|
| `index.html` | Home |
| `work-opportunity.html` | Work Opportunity |
| `about.html` | About Us |
| `services.html` | Services (+ consultation form) |
| `countries.html` | Countries / Destinations |
| `reviews.html` | Reviews |
| `contact.html` | Contact |
| `admin.html` | Admin (subtle link in footer) |

## Features implemented

- Sticky glass-style header + mobile hamburger
- Floating WhatsApp (pulse animation) + Sana AI assistant (stacked, non-overlapping)
- Hero slideshows (2s crossfade)
- Animated stats counters
- Full country names + FlagCDN flags
- Forminit enquiry forms with validation
- Review form (rating 1–10, word count, image preview + remove)
- Admin UI: login gate, tabs, hiring form, inactivity logout (1 min, plus immediate logout when the admin leaves/minimizes the page), password UI restricted to primary admin
- Forest green / champagne / ivory / terracotta / white / dark-text design system
- Responsive layout, SEO meta, accessibility basics

## Configuration

- `js/config.js` — public keys only (Forminit URL, Supabase URL + publishable key placeholder, admin emails)
- **Do not** put service-role or Groq API keys in frontend code
- Supabase SQL / RLS will be supplied separately after frontend sign-off
- Sana uses demo replies; point `EDVISA_CONFIG.ai.endpoint` at a secure backend for Groq

## Admin accounts (Auth via Supabase when connected)

- Primary: `contact@edvisa.in` (password change allowed)
- Staff: `edvisachd@gmail.com`, `edvisaconsultantpvtltd@gmail.com`

Admin login uses Supabase Authentication. The four authorised accounts are checked against Supabase; there is no demo-password fallback.

## Deploy

Upload the entire `edvisa-site` folder preserving `assets/`, `css/`, and `js/`.

## Contact

- Phone: +91 97185 61757  
- WhatsApp: +91 90846 58567  
- Email: contact@edvisa.in  
