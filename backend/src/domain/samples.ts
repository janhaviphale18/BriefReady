export const samples = [
  {
    key: "restaurant",
    label: "Restaurant",
    text: "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.",
  },
  {
    key: "photographer",
    label: "Photographer",
    text: "I run a small photography studio and need a portfolio website. I want something creative that shows my weddings and portraits. I will send the photos. I need it live before the wedding season.",
  },
  {
    key: "bakery",
    label: "Bakery",
    text: "We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.",
  },
] as const;

export function findSample(text: string): (typeof samples)[number] | null {
  const normalized = text.replace(/\s+/g, " ").trim();
  return samples.find((sample) => sample.text === normalized) ?? null;
}
