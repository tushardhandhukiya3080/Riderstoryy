import { T, useTranslation } from "./language";
import { wa } from "./data";

export const initialRanges = { low: 2800, high: 13200, km: 30 };
type Ranges = typeof initialRanges;
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const price = (n: number) => rupees.format(n);
const limit = 20000;

export function QuoteRanges({
  ranges,
  change,
  trip,
}: {
  ranges: Ranges;
  change: (next: Ranges) => void;
  trip: string;
}) {
  const tr = useTranslation();
  const { low, high, km } = ranges;
  const request = wa(
    [
      "Please check rental options for " + trip + ".",
      "Total budget: " + price(low) + " – " + price(high) + ".",
      "Pickup within " + km + " km of the selected location.",
    ].join("\n"),
  );
  return (
    <div className="quote-ranges">
      <details open className="refine">
        <summary>
          <T value="Total Price" />
        </summary>
        <div className="range-values">
          <output>{price(low)}</output>
          <output>{price(high)}</output>
        </div>
        <div className="range-track">
          <i
            style={{
              left: (low / limit) * 100 + "%",
              right: (1 - high / limit) * 100 + "%",
            }}
          />
          <input
            type="range"
            min={0}
            max={limit}
            step={100}
            value={low}
            aria-label={tr("Min Price")}
            aria-valuetext={price(low)}
            onChange={(e) =>
              change({
                ...ranges,
                low: Math.min(high - 100, Number(e.target.value)),
              })
            }
          />
          <input
            type="range"
            min={0}
            max={limit}
            step={100}
            value={high}
            aria-label={tr("Max Price")}
            aria-valuetext={price(high)}
            onChange={(e) =>
              change({
                ...ranges,
                high: Math.max(low + 100, Number(e.target.value)),
              })
            }
          />
        </div>
        <div className="range-ends">
          <T value="Min Price" />
          <span>
            <T value="Max Price" />
          </span>
        </div>
      </details>
      <details open className="refine">
        <summary>
          <T value="Distance" />
        </summary>
        <div className="range-values">
          <output>{km} km</output>
        </div>
        <div className="range-track">
          <i style={{ left: 0, right: ((30 - km) / 29) * 100 + "%" }} />
          <input
            type="range"
            min={1}
            max={30}
            value={km}
            aria-label={tr("Distance")}
            aria-valuetext={km + " km"}
            onChange={(e) => change({ ...ranges, km: Number(e.target.value) })}
          />
        </div>
        <div className="range-ends">
          <T value="Near" />
          <span>
            <T value="Far" />
          </span>
        </div>
      </details>
      <p>
        <T value="Quote preferences only. Prices and pickup distances are confirmed on request. These settings do not hide cars." />
      </p>
      <a href={request}>
        <T value="Ask on WhatsApp" /> ↗
      </a>
    </div>
  );
}
