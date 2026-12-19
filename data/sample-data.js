// Made-up sample data. It is written as a JSON object inside a .js file so
// the page can load it with a plain <script> tag. That works offline, even
// from file://, where fetching a .json file would be blocked.
window.Clipline = window.Clipline || {};

window.Clipline.sampleData = {
  // Parallel job slots each plan gets by default. Visitors can change them.
  plans: {
    free: { label: "Free", slots: 1 },
    creator: { label: "Creator", slots: 2 },
    enterprise: { label: "Enterprise", slots: 4 }
  },

  accounts: [
    { id: "pebble", name: "Pebble Hobby Lab", plan: "free", credits: 3000 },
    { id: "nightowl", name: "Night Owl Podcast", plan: "creator", credits: 30000 },
    { id: "harbor", name: "Harborline Help Desk Bot", plan: "enterprise", credits: 500000 }
  ],

  voices: [
    { id: "juniper", name: "Juniper" },
    { id: "atlas", name: "Atlas" },
    { id: "marigold", name: "Marigold" },
    { id: "quill", name: "Quill" },
    { id: "ember", name: "Ember" },
    { id: "sable", name: "Sable" }
  ],

  // "at" is the tick when the request arrives. Some lines repeat on purpose
  // so that cache hits show up early.
  requests: [
    { at: 0, account: "harbor", voice: "sable", text: "Thanks for calling Harborline. This call may be recorded." },
    { at: 0, account: "nightowl", voice: "quill", text: "Welcome back to Night Owl, the show about things that happen after midnight." },
    { at: 0, account: "pebble", voice: "juniper", text: "Hello world, this is my first robot voice." },
    { at: 1, account: "harbor", voice: "sable", text: "Please hold while we find the next available agent." },
    { at: 1, account: "harbor", voice: "atlas", text: "Press one for billing, two for orders, three for anything else." },
    { at: 2, account: "nightowl", voice: "quill", text: "This episode is brought to you by nobody, because we have no sponsors yet." },
    { at: 3, account: "pebble", voice: "juniper", text: "Testing, testing, one two three." },
    { at: 3, account: "harbor", voice: "sable", text: "Thanks for calling Harborline. This call may be recorded." },
    { at: 4, account: "harbor", voice: "sable", text: "Please hold while we find the next available agent." },
    { at: 4, account: "nightowl", voice: "marigold", text: "Tonight's guest spent eleven years mapping every streetlight in her town." },
    { at: 5, account: "pebble", voice: "ember", text: "Narrating my cat's day: nap, snack, nap, stare at wall, nap." },
    { at: 5, account: "harbor", voice: "atlas", text: "Press one for billing, two for orders, three for anything else." },
    { at: 6, account: "harbor", voice: "sable", text: "Your estimated wait time is under two minutes." },
    { at: 6, account: "nightowl", voice: "quill", text: "Welcome back to Night Owl, the show about things that happen after midnight." },
    { at: 7, account: "pebble", voice: "juniper", text: "Hello world, this is my first robot voice." },
    { at: 7, account: "harbor", voice: "sable", text: "Thanks for calling Harborline. This call may be recorded." },
    { at: 8, account: "harbor", voice: "marigold", text: "Thanks for calling Harborline. This call may be recorded." },
    { at: 8, account: "nightowl", voice: "atlas", text: "Quick correction from last week: the bridge has nine arches, not eight." },
    { at: 9, account: "harbor", voice: "sable", text: "Please hold while we find the next available agent." },
    { at: 9, account: "pebble", voice: "juniper", text: "Can you read this in a pirate voice? Arr, probably not." },
    { at: 10, account: "pebble", voice: "ember", text: "Narrating my cat's day: nap, snack, nap, stare at wall, nap." },
    { at: 10, account: "harbor", voice: "sable", text: "Your estimated wait time is under two minutes." },
    { at: 11, account: "nightowl", voice: "quill", text: "That's all for tonight. Stay curious, and get some sleep." },
    { at: 12, account: "harbor", voice: "atlas", text: "Press one for billing, two for orders, three for anything else." },
    { at: 13, account: "harbor", voice: "sable", text: "Thanks for calling Harborline. This call may be recorded." },
    { at: 14, account: "nightowl", voice: "quill", text: "That's all for tonight. Stay curious, and get some sleep." }
  ]
};
