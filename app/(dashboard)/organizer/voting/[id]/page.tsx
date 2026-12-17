import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/errors";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { Button, buttonVariants } from "@/components/ui/button";
import { DeleteCampaignButton } from "@/components/voting/DeleteCampaignButton";
import {
  ArrowLeft,
  Users,
  Vote,
  Clock3,
  Trophy,
  Pencil,
} from "lucide-react";
interface VotingCampaignPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    created?: string;
    updated?: string;
  }>;
}

export default async function VotingCampaignPage({
  params,
  searchParams,
}: VotingCampaignPageProps) {
  const { id } = await params;
  const { created, updated } = await searchParams;
  if (!isUuid(id)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirectedFrom=/organizer/voting/${id}`);

  const campaign = await prisma.votingCampaign.findUnique({
    where: {
      id,
    },
    include: {
      nominees: {
        orderBy: {
          voteCount: "desc",
        },
      },
      event: true,
    },
  });

  if (!campaign || campaign.organizerId !== user.id) {
    notFound();
  }

  const now = new Date();

  const isUpcoming = now < new Date(campaign.startsAt);
  const isLive =
    now >= new Date(campaign.startsAt) &&
    now <= new Date(campaign.endsAt);

  const isEnded = now > new Date(campaign.endsAt);

  const totalVotes = campaign.nominees.reduce(
    (sum, nominee) => sum + nominee.voteCount,
    0
  );

  return (
    <main>
      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/organizer/voting"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to campaigns
          </Link>

          {/*
            Campaign actions.
            Before, these three buttons sat in one row that could not wrap, so on a phone
            "Delete" was pushed off the right edge. Now on phones the public-page link takes
            a full row and Edit / Delete share the row below; from sm up it is one row again.
          */}
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-3">
            <Link
              href={`/vote/${campaign.id}`}
              target="_blank"
              data-press
              className={cn(buttonVariants({ variant: "secondary" }), "col-span-2 w-full sm:w-auto")}
            >
              Open Public Voting Page
            </Link>

            <Link
              href={`/organizer/voting/${campaign.id}/edit`}
              data-press
              className={cn(buttonVariants(), "w-full gap-2 sm:w-auto")}
            >
              <Pencil className="h-4 w-4" />
              Edit Campaign
            </Link>

            <DeleteCampaignButton campaignId={campaign.id} />
          </div>
        </div>

        {updated === "true" && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            ✅ Changes saved.
          </div>
        )}

        {created === "true" && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Campaign created
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 sm:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-violet-500">
                  Voting Campaign
                </p>

                <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl md:text-4xl">
                  {campaign.title}
                </h1>

                {campaign.description && (
                  <p className="mt-4 max-w-3xl break-words text-slate-600">
                    {campaign.description}
                  </p>
                )}

                {campaign.event && (
                  <div className="mt-4 inline-flex max-w-full items-center break-words rounded-[10px] bg-violet-50 px-4 py-2 text-sm font-medium text-violet-700">
                    Linked Event: {campaign.event.title}
                  </div>
                )}
              </div>

              <div
                className={`w-fit shrink-0 rounded-[10px] px-4 py-2 text-sm font-semibold ${
 isLive
 ? "bg-emerald-50 text-emerald-700"
 : isUpcoming
 ? "bg-amber-50 text-amber-700"
 : "bg-slate-100 text-slate-600"
 }`}
              >
                {isLive
                  ? "Voting Live"
                  : isUpcoming
                  ? "Upcoming"
                  : "Voting Ended"}
              </div>
            </div>
          </div>

          {/* Campaign numbers: two per row on phones, four across from md up. */}
          <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-4 sm:gap-4 sm:p-6 md:grid-cols-4">
            <div className="min-w-0 rounded-2xl bg-slate-50 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500">Nominees</p>
                <Users className="h-5 w-5 shrink-0 text-slate-400" />
              </div>

              <p className="mt-3 break-words text-2xl font-semibold text-slate-900 sm:text-3xl">
                {campaign.nominees.length}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl bg-slate-50 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500">Total Votes</p>
                <Vote className="h-5 w-5 text-slate-400" />
              </div>

              <p className="mt-3 break-words text-2xl font-semibold text-slate-900 sm:text-3xl">
                {totalVotes.toLocaleString()}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl bg-slate-50 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500">Price Per Vote</p>
                <Trophy className="h-5 w-5 text-slate-400" />
              </div>

              <p className="mt-3 break-words text-2xl font-semibold text-slate-900 sm:text-3xl">
                ₦{(campaign.pricePerVoteKobo / 100).toLocaleString()}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl bg-slate-50 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500">Ends</p>
                <Clock3 className="h-5 w-5 text-slate-400" />
              </div>

              <p className="mt-3 text-sm font-semibold text-slate-900">
                {new Date(campaign.endsAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">
                Nominee Leaderboard
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Live ranking based on total votes received.
              </p>
            </div>

            <div className="space-y-4">
              {campaign.nominees.map((nominee, index) => {
                const percentage =
                  totalVotes > 0
                    ? (nominee.voteCount / totalVotes) * 100
                    : 0;

                const nomineeAlt =
                  typeof nominee.name === "string" ? nominee.name : "";

                return (
                  <div
                    key={nominee.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:gap-5 md:flex-row md:items-center md:justify-between">
                      {/* Rank, photo and name. Rank and photo keep their size; the name wraps. */}
                      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700 sm:h-10 sm:w-10">
                          #{index + 1}
                        </div>

                        {nominee.imageUrl ? (
                          <img
                            src={nominee.imageUrl}
                            alt={nomineeAlt}
                            className="h-12 w-12 shrink-0 rounded-full object-cover sm:h-16 sm:w-16"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400 sm:h-16 sm:w-16">
                            <Users className="h-6 w-6" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <h3 className="break-words text-base font-semibold text-slate-900 sm:text-lg">
                            {nominee.name}
                          </h3>

                          {nominee.bio && (
                            <p className="mt-1 break-words text-sm text-slate-500">
                              {nominee.bio}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Vote bar: full width under the name on phones, a fixed-width column on md+. */}
                      <div className="w-full md:w-auto md:min-w-[180px]">
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <span className="font-medium text-slate-600">
                            Votes
                          </span>

                          <span className="font-semibold text-slate-900">
                            {nominee.voteCount.toLocaleString()}
                          </span>
                        </div>

                        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-violet-600"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>

                        <p className="mt-2 text-right text-xs text-slate-500">
                          {percentage.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}