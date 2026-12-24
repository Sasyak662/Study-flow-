package app.studyflow.android;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Back-up for study reminders: the phone runs this about every 15 minutes, so a reminder still arrives when the
 *  phone's battery saver dropped its alarm. It survives a restart. */
public class ReminderJob extends JobService {
    private static final int ID = 4107;

    static void keep(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == ID) return;
            js.schedule(new JobInfo.Builder(ID, new ComponentName(c, ReminderJob.class)).setPeriodic(15 * 60000L).setPersisted(true).build());
        } catch (Exception ignored) {}
    }

    @Override public boolean onStartJob(JobParameters p) { Reminders.catchUp(this); return false; }
    @Override public boolean onStopJob(JobParameters p) { return false; }
}
