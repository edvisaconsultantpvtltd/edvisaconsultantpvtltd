/**
 * EDVisa — public configuration only.
 * Never place service-role, Groq, or other secret keys here.
 */
window.EDVISA_CONFIG = {
  siteName: "EDVisa Consultant Pvt. Ltd.",
  siteUrl: "https://edvisa.in",
  forminitUrl: "https://forminit.com/f/fcnse77iagt",
  whatsapp: "919084658567",
  phone: "+919718561757",
  email: "contact@edvisa.in",
  supabase: {
    url: "https://ocpumxrznbyapmcnberh.supabase.co",
    anonKey: "sb_publishable_Md0co12pCQkmk563d2-HyA__pp1R6Wo",
  },
  ai: {
    // Public Edge Function URL (anon key is sent as apikey header; Groq secret stays on the server)
    endpoint: "https://ocpumxrznbyapmcnberh.supabase.co/functions/v1/sana",
    enabled: true,
  },
  adminEmails: {
    primary: "contact@edvisa.in",
    staff: [
      "edvisachd@gmail.com",
      "edvisaconsultantpvtltd@gmail.com",
      "consult@edvisa.in",
    ],
  },
  inactivityMs: 60 * 1000,
};
