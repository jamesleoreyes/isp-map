import { type Quote, quoteText } from "../_lib/prices";

/**
 * A provider's price from its broadband label: the plan it's for, any
 * range by area, what an introductory price becomes, and the label.
 */
export function PriceLine({ quote, name }: { quote: Quote; name: string }) {
  const { price, terms } = quoteText(quote);
  return (
    <p className="ps-7 text-xs">
      <span className="font-medium">{price}</span>
      <span className="text-muted-foreground">
        {" "}
        {terms} ·{" "}
        <a
          href={quote.source}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${name}'s broadband label`}
          className="underline underline-offset-2 hover:text-foreground"
        >
          Label
        </a>
      </span>
    </p>
  );
}
