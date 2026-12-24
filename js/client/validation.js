// Validation rules used by BOTH the browser and the server (write once, reuse).
const RULES = {
  name: [/^\p{L}[\p{L} .'-]{2,50}$/u, "Name: 2-50 letters"],
  email: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email, like you@example.com"],
  password: [/^(?=.*\d).{8,64}$/, "Password: at least 8 characters with a number"],
  phone: [/^(01[0125]\d{8})?$/, "Phone: 11 digits starting with 010, 011, 012 or 015"],
  title: [/^.{5,80}$/, "Title: 5-80 characters"],
  description: [/^[\s\S]{10,1000}$/, "Description: 10-1000 characters"],
  address: [/^.{5,150}$/, "Address: 5-150 characters"],
  price: [/^[1-9]\d{0,5}$/, "Price: a whole number above 0"],
  distance: [/^\d{1,5}$/, "Distance: a whole number in metres"],
  message: [/^[\s\S]{1,1000}$/, "Write a message (up to 1000 characters)"],
};

// Parameters: the data and the field names. Returns { field: message } for wrong fields.
function validate(data, fields) {
  const errors = {};
  for (const field of fields) {
    const [pattern, message] = RULES[field];
    if (!pattern.test(String(data?.[field] ?? "").trim())) errors[field] = message;
  }
  return errors;
}

if (typeof module !== "undefined") module.exports = { validate }; // for the server
