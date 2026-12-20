// Loaded before a profiled server, see profile.sh. Ends the process after STOP_AFTER seconds.
setTimeout(() => process.exit(0), Number(process.env.STOP_AFTER ?? 20) * 1000).unref?.()
