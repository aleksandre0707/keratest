import Link from "next/link";
import { loginPath } from "@/lib/auth";
import { getMyReview } from "@/lib/data/account";
import { getSessionUser } from "@/lib/supabase/session";
import { ReviewForm } from "./review-form";
import { Stars } from "./stars";

/**
 * The visitor's own corner of the reviews section: an invitation to sign in,
 * the form, or the state of the review they already wrote. Depends on the
 * session, so render it inside <Suspense>.
 */
export async function ReviewBox({ productId, path }: { productId: number; path: string }) {
  const user = await getSessionUser();

  if (!user) {
    return (
      <p className="text-sm text-muted">
        შეფასების დასაწერად{" "}
        <Link
          href={loginPath(`${path}#reviews`)}
          className="font-semibold text-brand hover:underline"
        >
          შედით ანგარიშში
        </Link>
        .
      </p>
    );
  }

  const mine = await getMyReview(user.id, productId);
  if (!mine) return <ReviewForm productId={productId} />;

  // An approved review is already in the public list above.
  if (mine.approved) return null;
  return (
    <div data-testid="my-review" className="rounded-xl bg-surface px-4 py-3.5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
        თქვენი შეფასება
        <Stars rating={mine.rating} />
        <span className="rounded-full bg-wait-soft px-2.5 py-0.5 text-[13px] text-wait">
          ელოდება შემოწმებას
        </span>
      </p>
      {mine.body && <p className="mt-1.5 text-sm leading-relaxed text-muted">{mine.body}</p>}
    </div>
  );
}
