import { type Quote, quoteText } from "../_lib/prices";

/**
 * What a provider's price is for, under its lines once opened: the plan,
 * any range by area, what an introductory price becomes, and the label
 * it's read from.
 */
export function PriceLine({ quote, name }: { quote: Quote; name: string }) {
  const { terms } = quoteText(quote);
  return (
    <p className="pt-0.5 text-muted-foreground">
      Price {terms} ·{" "}
      <a
        href={quote.source}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${name}'s broadband label`}
        className="underline underline-offset-2 hover:text-foreground"
      >
        Label
      </a>
    </p>
  );
}
