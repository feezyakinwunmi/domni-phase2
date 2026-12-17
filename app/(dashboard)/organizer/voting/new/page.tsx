import Link from "next/link";
import { CampaignForm } from "../Campaignform";

export default function NewCampaignPage() {
  return (
    <main>
      <div className="mx-auto max-w-4xl">
        {/* Title and Back button side by side; Back keeps its size on narrow phones. */}
        <div className="mb-6 flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <p className="text-sm font-medium text-violet-600">
              Voting Campaign
            </p>

            <h1 className="mt-1 text-2xl font-semibold text-slate-900 sm:text-3xl">
              Create Campaign
            </h1>
          </div>

          <Link
            href="/organizer/voting"
            className="shrink-0 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            ← Back
          </Link>
        </div>

        <CampaignForm />
      </div>
    </main>
  );
}