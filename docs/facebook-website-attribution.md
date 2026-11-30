# SCT website advertising attribution

## Landing-page links

Use the existing quote form as the default landing page:

`https://seekchinatravel.com/quote?utm_source=facebook&utm_medium=paid_social&utm_campaign=malaysia_china_tour&utm_content=zhangjiajie_video`

For a different audience, campaign, or creative, change the relevant UTM values. Keep `utm_source`, `utm_medium`, and `utm_campaign`; use `utm_content` to distinguish ads or creatives. The site also captures Meta's `fbclid` when it is present.

## What the website records

- Captures the first set of UTM parameters and `fbclid` on landing.
- Retains them in session storage while the visitor navigates between website pages in the same tab.
- Appends the attribution block to the inquiry's existing `message` field after a successful form submission.
- Covers the Contact page, Quote page, destination/travel-guide Quick Inquiry, and tour-detail Quick Inquiry.
- Keeps the existing `source = website` value and database schema unchanged to preserve the current Supabase insert policy.

## Optional Meta Pixel

Set `NEXT_PUBLIC_META_PIXEL_ID` in the Cloudflare Pages environment variables and trigger a new deployment to enable the Pixel. With that value present, the site sends PageView events on public-page navigation and sends a standard Lead event only after Supabase confirms that an inquiry was saved.

No Pixel ID is hard-coded in the repository. Consider applicable cookie-consent and privacy requirements for the countries where the site advertises before enabling the Pixel.
