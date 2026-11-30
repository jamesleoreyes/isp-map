/** Every state, district and territory the FCC publishes availability for. */
export type State = { usps: string; fips: string; name: string };

export const STATES: readonly State[] = [
  { usps: "AL", fips: "01", name: "Alabama" },
  { usps: "AK", fips: "02", name: "Alaska" },
  { usps: "AZ", fips: "04", name: "Arizona" },
  { usps: "AR", fips: "05", name: "Arkansas" },
  { usps: "CA", fips: "06", name: "California" },
  { usps: "CO", fips: "08", name: "Colorado" },
  { usps: "CT", fips: "09", name: "Connecticut" },
  { usps: "DE", fips: "10", name: "Delaware" },
  { usps: "DC", fips: "11", name: "District of Columbia" },
  { usps: "FL", fips: "12", name: "Florida" },
  { usps: "GA", fips: "13", name: "Georgia" },
  { usps: "HI", fips: "15", name: "Hawaii" },
  { usps: "ID", fips: "16", name: "Idaho" },
  { usps: "IL", fips: "17", name: "Illinois" },
  { usps: "IN", fips: "18", name: "Indiana" },
  { usps: "IA", fips: "19", name: "Iowa" },
  { usps: "KS", fips: "20", name: "Kansas" },
  { usps: "KY", fips: "21", name: "Kentucky" },
  { usps: "LA", fips: "22", name: "Louisiana" },
  { usps: "ME", fips: "23", name: "Maine" },
  { usps: "MD", fips: "24", name: "Maryland" },
  { usps: "MA", fips: "25", name: "Massachusetts" },
  { usps: "MI", fips: "26", name: "Michigan" },
  { usps: "MN", fips: "27", name: "Minnesota" },
  { usps: "MS", fips: "28", name: "Mississippi" },
  { usps: "MO", fips: "29", name: "Missouri" },
  { usps: "MT", fips: "30", name: "Montana" },
  { usps: "NE", fips: "31", name: "Nebraska" },
  { usps: "NV", fips: "32", name: "Nevada" },
  { usps: "NH", fips: "33", name: "New Hampshire" },
  { usps: "NJ", fips: "34", name: "New Jersey" },
  { usps: "NM", fips: "35", name: "New Mexico" },
  { usps: "NY", fips: "36", name: "New York" },
  { usps: "NC", fips: "37", name: "North Carolina" },
  { usps: "ND", fips: "38", name: "North Dakota" },
  { usps: "OH", fips: "39", name: "Ohio" },
  { usps: "OK", fips: "40", name: "Oklahoma" },
  { usps: "OR", fips: "41", name: "Oregon" },
  { usps: "PA", fips: "42", name: "Pennsylvania" },
  { usps: "RI", fips: "44", name: "Rhode Island" },
  { usps: "SC", fips: "45", name: "South Carolina" },
  { usps: "SD", fips: "46", name: "South Dakota" },
  { usps: "TN", fips: "47", name: "Tennessee" },
  { usps: "TX", fips: "48", name: "Texas" },
  { usps: "UT", fips: "49", name: "Utah" },
  { usps: "VT", fips: "50", name: "Vermont" },
  { usps: "VA", fips: "51", name: "Virginia" },
  { usps: "WA", fips: "53", name: "Washington" },
  { usps: "WV", fips: "54", name: "West Virginia" },
  { usps: "WI", fips: "55", name: "Wisconsin" },
  { usps: "WY", fips: "56", name: "Wyoming" },
  { usps: "AS", fips: "60", name: "American Samoa" },
  { usps: "GU", fips: "66", name: "Guam" },
  { usps: "MP", fips: "69", name: "Northern Mariana Islands" },
  { usps: "PR", fips: "72", name: "Puerto Rico" },
  { usps: "VI", fips: "78", name: "U.S. Virgin Islands" },
];

/** Reads "RI,NC" or "all" into states, refusing codes it doesn't know. */
export function parseStates(list: string): State[] {
  if (list.trim().toLowerCase() === "all") return [...STATES];
  return list.split(",").map((code) => {
    const usps = code.trim().toUpperCase();
    const state = STATES.find((s) => s.usps === usps);
    if (!state)
      throw new Error(`Unknown state "${code}". Use USPS codes like RI,NC.`);
    return state;
  });
}
