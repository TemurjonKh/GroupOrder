-- The 5-minute reminder needs a finer clock than every two minutes. Scheduling the same job name
-- again replaces its schedule.
select cron.schedule('queue-reminders', '* * * * *', 'select public.queue_reminders()');
