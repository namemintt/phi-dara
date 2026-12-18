"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { PdfIcon, PinIcon, ShareIcon } from "@/components/icons";
import { ErrorNote } from "@/components/tasks/DateNav";
import { Modal } from "@/components/top/Modal";
import { ShareDialog } from "@/components/trips/ShareDialog";
import { TripForm } from "@/components/trips/TripForm";
import { TripProvider, useTrip } from "@/components/trips/TripProvider";
import { Avatars, LengthLabel, Photo, Soon, dateRange, ghostBtn } from "@/components/trips/parts";
import { daysBetween, tripPhase } from "@/lib/trips";
import { useToday } from "@/lib/useToday";

export function TripShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <TripProvider id={id} key={id}>
      <Gate>{children}</Gate>
    </TripProvider>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Trips");
  const api = useTrip();
  if (api.state === "missing") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted">{t("notFound")}</p>
        <Link href="/trips" className="text-sm text-sage">‹ {t("allTrips")}</Link>
      </div>
    );
  }
  if (api.state === "loading" || !api.trip) {
    return (
      <>
        {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}
        <p className="text-sm text-muted">{t("loading")}</p>
      </>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Hero />
      {api.error && <ErrorNote message={api.error} onClose={api.clearError} />}
      {children}
    </div>
  );
}

function Hero() {
  const t = useTranslations("Trips");
  const api = useTrip();
  const router = useRouter();
  const today = useToday();
  const trip = api.trip!;
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const phase = today ? tripPhase(trip, today) : null;
  const cover = trip.cover_path ? api.photos.get(trip.cover_path) : undefined;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <Photo url={cover} label={t("cover")} className="h-20 w-32 shrink-0 rounded-xl" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{trip.name}</h1>
          {phase === "upcoming" && today && (
            <span className="rounded-full bg-sage-tint px-2.5 py-0.5 text-xs font-medium text-sage">
              {t("inDays", { count: daysBetween(today, trip.start_date!) })}
            </span>
          )}
          {phase === "now" && <span className="rounded-full bg-amber/25 px-2.5 py-0.5 text-xs font-semibold">{t("happeningNow")}</span>}
          {phase === "wishlist" && <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-medium">{t("wishlist")}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          {trip.places.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <PinIcon size={15} />
              {trip.places.join(" · ")}
            </span>
          )}
          {trip.start_date && trip.end_date ? (
            <>
              <span>{dateRange(trip.start_date, trip.end_date)}</span>
              <b className="font-semibold text-ink">
                <LengthLabel start={trip.start_date} end={trip.end_date} />
              </b>
            </>
          ) : (
            <span>{t("noDatesYet")}</span>
          )}
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2.5">
        <span className="flex items-center gap-2">
          <Avatars members={api.members} />
          <span className="text-sm text-muted">{t("going", { count: api.members.length })}</span>
        </span>
        <button type="button" onClick={() => setSharing(true)} className={ghostBtn}>
          <ShareIcon size={15} />
          {t("share")}
        </button>
        {api.canEdit && (
          <button type="button" onClick={() => setEditing(true)} className={ghostBtn}>
            {t("edit")}
          </button>
        )}
        <button type="button" disabled title={t("pdfLater")} className={`${ghostBtn} text-muted`}>
          <PdfIcon size={15} />
          PDF <Soon />
        </button>
      </div>

      <Modal open={sharing} onClose={() => setSharing(false)} label={t("shareTitle", { name: trip.name })}>
        <ShareDialog onClose={() => setSharing(false)} />
      </Modal>

      <Modal open={editing} onClose={() => setEditing(false)} label={t("editTrip")}>
        <h2 className="mb-4 text-lg font-semibold">{t("editTrip")}</h2>
        <TripForm
          initial={trip}
          coverUrl={cover}
          submitLabel={t("save")}
          busy={busy}
          onSubmit={async (v, file) => {
            setBusy(true);
            let cover_path = trip.cover_path;
            if (file) {
              const path = await api.uploadPhoto(file);
              if (path) {
                api.removePhoto(trip.cover_path);
                cover_path = path;
              }
            }
            api.updateTrip({ ...v, cover_path });
            setBusy(false);
            setEditing(false);
          }}
        />
        {api.role === "owner" && (
          <div className="mt-4 flex justify-end border-t border-line pt-3">
            <button
              type="button"
              onClick={async () => {
                if (!confirm) return setConfirm(true);
                if (await api.deleteTrip()) router.replace("/trips");
              }}
              className="rounded-full px-3 py-1 text-xs font-medium text-clay hover:bg-clay/10"
            >
              {confirm ? t("confirmDelete") : t("deleteTrip")}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
