export interface Sample {
  key: "restaurant" | "photographer" | "bakery";
  label: string;
  description: string;
  text: string;
}

export const samples: Sample[] = [
  {
    key: "restaurant",
    label: "Restaurant",
    description: "A modern site with booking soon and a menu to come.",
    text: "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.",
  },
  {
    key: "photographer",
    label: "Photographer",
    description: "A creative portfolio with photos supplied by the client.",
    text: "I run a small photography studio and need a portfolio website. I want something creative that shows my weddings and portraits. I will send the photos. I need it live before the wedding season.",
  },
  {
    key: "bakery",
    label: "Bakery",
    description: "Cake orders for collection, a gallery and an about page.",
    text: "We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.",
  },
];

export function isSavedSample(request: string): boolean {
  const normalized = request.replace(/\s+/g, " ").trim();
  return samples.some((sample) => sample.text === normalized);
}
