import { sampleStories } from "./sample-stories.ts";
import type { Family } from "./types.ts";

// Fictional sample data. Never put a real family here.
const saxena: Family = {
  id: "saxena",
  name: "Saxena",
  meId: "neha",
  people: [
    { id: "raghunath", name: "Raghunath Saxena", familyName: "Dada", birthYear: 1938, deathYear: 2014, label: ["#23484c", "#e9cf96"] },
    { id: "kamla", name: "Kamla Saxena", familyName: "Dadi", birthYear: 1943, label: ["#8d2f4a", "#f0c9b0"] },
    { id: "gopal", name: "Gopal Verma", familyName: "Nana", birthYear: 1941, label: ["#3b5b8c", "#e8dcc0"] },
    { id: "sarla", name: "Sarla Verma", familyName: "Nani", birthYear: 1946, label: ["#1f7a74", "#f2b98a"] },
    { id: "vikram", name: "Vikram Mathur", familyName: "Fufaji", birthYear: 1967, label: ["#6b4a2f", "#c9d3b0"] },
    { id: "anita", name: "Anita Mathur", familyName: "Bua", birthYear: 1970, label: ["#c4502f", "#f3d98f"] },
    { id: "suresh", name: "Suresh Saxena", familyName: "Papa", birthYear: 1965, label: ["#274690", "#f0b44c"] },
    { id: "meena", name: "Meena Saxena", familyName: "Mummy", birthYear: 1968, label: ["#d9822b", "#f6e3c0"] },
    { id: "neha", name: "Neha Saxena", familyName: "Neha", birthYear: 1994, label: ["#2f7d55", "#f4c6c0"] },
    { id: "arjun", name: "Arjun Rao", familyName: "Arjun", birthYear: 1992, label: ["#5d4a96", "#d8d0ec"] },
    { id: "rohan", name: "Rohan Saxena", familyName: "Rohan", birthYear: 1998, label: ["#b5302f", "#bcd6dc"] },
    { id: "tara", name: "Tara Rao", familyName: "Tara", birthYear: 2026, label: ["#d9709a", "#fbe9a8"] },
  ],
  relationships: [
    { from: "raghunath", to: "kamla", kind: "partner_of" },
    { from: "gopal", to: "sarla", kind: "partner_of" },
    { from: "vikram", to: "anita", kind: "partner_of" },
    { from: "suresh", to: "meena", kind: "partner_of" },
    { from: "neha", to: "arjun", kind: "partner_of" },
    { from: "raghunath", to: "anita", kind: "parent_of" },
    { from: "kamla", to: "anita", kind: "parent_of" },
    { from: "raghunath", to: "suresh", kind: "parent_of" },
    { from: "kamla", to: "suresh", kind: "parent_of" },
    { from: "gopal", to: "meena", kind: "parent_of" },
    { from: "sarla", to: "meena", kind: "parent_of" },
    { from: "suresh", to: "neha", kind: "parent_of" },
    { from: "meena", to: "neha", kind: "parent_of" },
    { from: "suresh", to: "rohan", kind: "parent_of" },
    { from: "meena", to: "rohan", kind: "parent_of" },
    { from: "neha", to: "tara", kind: "parent_of" },
    { from: "arjun", to: "tara", kind: "parent_of" },
  ],
  stories: sampleStories,
  questions: [
    { id: "salary", week: "This week", title: "The First Salary", text: "Apni pehli kamai ke baare mein batao. Kitni thi, aur uska kya kiya?", textEn: "Tell us about your first salary. How much was it, and what did you do with it?", print: "/prints/salary.jpg" },
    { id: "radio", week: "14 December", title: "Evenings Before Television", text: "TV aur phone se pehle shaam kaise guzarti thi?", textEn: "How did your family spend its evenings before television and phones?", print: "/prints/radio.jpg" },
    { id: "wedding", week: "7 December", title: "The Day You Met", text: "Apne jeevan saathi se pehli baar kab mile the?", textEn: "How did you first meet the person you married?", print: "/prints/wedding.jpg" },
    { id: "mango", week: "30 November", title: "Childhood Mischief", text: "Bachpan ki sabse badi shararat kya thi?", textEn: "What is the worst mischief you got up to as a child?", print: "/prints/mango.jpg" },
    { id: "scooter", week: "23 November", title: "The Trip You Still Talk About", text: "Woh kaunsa safar tha jo aaj tak yaad hai?", textEn: "Which journey do you still talk about?", print: "/prints/scooter.jpg" },
    { id: "hostel", week: "16 November", title: "College Days", text: "College ke din, ya us umar ke din, kaise the?", textEn: "What were your college days like, or your life at that age?", print: "/prints/hostel.jpg" },
    { id: "lesson", week: "9 November", title: "What Life Taught You", text: "Zindagi ki kaunsi seekh aap agli peedhi ko dena chahenge?", textEn: "What lesson would you like to pass on to the next generation?", print: "/prints/lesson.jpg" },
  ],
  messages: [
    { id: "m1", fromId: "rohan", time: "Sun 9:12", text: "Papa you never told us about the saree!!" },
    { id: "m2", fromId: "suresh", time: "Sun 9:20", text: "Kisi ne poocha hi nahi tha." },
    { id: "m3", fromId: "suresh", time: "Sun 9:41", storyId: "pehli-salary" },
    { id: "m4", fromId: "kamla", time: "Sun 10:05", audio: "/sample/voice-note.m4a" },
    { id: "m5", fromId: "arjun", time: "Sun 10:11", text: "Dadi please show us tomorrow. I will bring jalebi." },
    { id: "m6", fromId: "neha", time: "Sun 10:14", text: "Can we do school days next? Nani has so many stories." },
  ],
};

const empty: Family = { id: "empty", name: "New", people: [], relationships: [], stories: [], questions: [], messages: [] };

export const families: Record<string, Family> = { saxena, empty };
