# Starts one program in a job of its own and answers questions about it, one
# line of JSON for each line it is sent. run-watched.mjs is what talks to it.
# The first line is the program: {exe, args, cwd, env, out, err, stopAt}. Then:
#   state     its exit code, or null while it runs
#   list      the ids in the job, and every process on the computer
#   kill      list, then ends the program's own process and no other
#   stopped   null while `stopAt` waits, then whether it stopped the program
#   go        lets a held program go on
#   ask       Ctrl+Break to the program and what shares its console group
#   commands  the command line of each process id that follows
#   end       ends whatever is left in the job
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -TypeDefinition @'
using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.IO;
using System.Text;
using System.Threading;

public static class Job {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct StartupInfo { public int cb; public string r1, desktop, title; public int x, y, w, h, cw, ch, fill, flags; public short show, r2; public IntPtr r3, stdin, stdout, stderr; }
  [StructLayout(LayoutKind.Sequential)]
  struct ProcessInfo { public IntPtr process, thread; public int pid, tid; }
  [StructLayout(LayoutKind.Sequential)]
  struct Security { public int length; public IntPtr descriptor; public int inherit; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct Entry { public int size, usage, pid; public IntPtr heap; public int module, threads, parent, priority, flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string exe; }

  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string name);
  [DllImport("kernel32", SetLastError = true)] static extern bool SetInformationJobObject(IntPtr job, int kind, IntPtr info, int size);
  [DllImport("kernel32", SetLastError = true)] static extern bool QueryInformationJobObject(IntPtr job, int kind, IntPtr info, int size, IntPtr used);
  [DllImport("kernel32", SetLastError = true)] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32", SetLastError = true)] static extern bool TerminateJobObject(IntPtr job, uint code);
  [DllImport("kernel32", SetLastError = true)] static extern bool TerminateProcess(IntPtr process, uint code);
  [DllImport("kernel32", SetLastError = true)] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
  [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h, uint ms);
  [DllImport("kernel32")] static extern uint ResumeThread(IntPtr thread);
  [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
  [DllImport("ntdll")] static extern int NtSuspendProcess(IntPtr process);
  [DllImport("ntdll")] static extern int NtResumeProcess(IntPtr process);
  [DllImport("kernel32", SetLastError = true)] static extern bool GenerateConsoleCtrlEvent(uint kind, int group);
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateFile(string name, uint access, uint share, ref Security s, uint how, uint flags, IntPtr t);
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool CreateProcess(string exe, StringBuilder line, IntPtr a, IntPtr b, bool inherit, uint flags, IntPtr env, string cwd, ref StartupInfo si, out ProcessInfo pi);
  [DllImport("kernel32", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint what, int pid);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr s, ref Entry e);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr s, ref Entry e);
  [DllImport("kernel32")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
  [DllImport("kernel32")] static extern bool GetProcessTimes(IntPtr p, out long start, out long end, out long kernel, out long user);

  static IntPtr job, process;
  static int pid;
  static void Check(bool ok) { if (!ok) throw new Win32Exception(); }

  static string Quote(string a) {
    if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;
    var b = new StringBuilder("\""); int slashes = 0;
    foreach (char c in a) {
      if (c == '\\') { slashes++; continue; }
      b.Append('\\', c == '"' ? slashes * 2 + 1 : slashes).Append(c); slashes = 0;
    }
    return b.Append('\\', slashes * 2).Append('"').ToString();
  }

  static IntPtr Open(string name, uint access, uint how) {
    var s = new Security { inherit = 1 }; s.length = Marshal.SizeOf(s);
    IntPtr h = CreateFile(name, access, 7, ref s, how, 0x80, IntPtr.Zero);
    Check(h != new IntPtr(-1)); return h;
  }

  public static int Start(string exe, string[] args, string cwd, string[] env, string stdout, string stderr) {
    job = CreateJobObject(IntPtr.Zero, null); Check(job != IntPtr.Zero);
    // Whatever is left goes when this process does.
    int size = IntPtr.Size == 8 ? 144 : 112;
    IntPtr info = Marshal.AllocHGlobal(size);
    for (int i = 0; i < size; i++) Marshal.WriteByte(info, i, 0);
    Marshal.WriteInt32(info, 16, 0x2000);
    Check(SetInformationJobObject(job, 9, info, size));
    var line = new StringBuilder(Quote(exe));
    foreach (string a in args) line.Append(' ').Append(Quote(a));
    var si = new StartupInfo { flags = 0x100 }; si.cb = Marshal.SizeOf(si);
    si.stdin = Open("NUL", 0x80000000, 3); si.stdout = Open(stdout, 0x4, 4); si.stderr = Open(stderr, 0x4, 4);
    Array.Sort(env, StringComparer.OrdinalIgnoreCase);
    IntPtr block = Marshal.StringToHGlobalUni(string.Join("\0", env) + "\0\0");
    ProcessInfo pi;
    // suspended, with a console group of its own and a Unicode environment
    Check(CreateProcess(exe, line, IntPtr.Zero, IntPtr.Zero, true, 0x4 | 0x200 | 0x400, block, cwd, ref si, out pi));
    process = pi.process; pid = pi.pid;
    if (!AssignProcessToJobObject(job, process)) { var e = new Win32Exception(); TerminateProcess(process, 1); throw e; }
    if (watcher != null) watcher.Start();
    ResumeThread(pi.thread); CloseHandle(pi.thread);
    CloseHandle(si.stdin); CloseHandle(si.stdout); CloseHandle(si.stderr);
    return pid;
  }

  // Waits for a change to a path, or for so many lines in a file, without a
  // pause: the program's own next step is only a moment away.
  static Thread watcher;
  public static volatile bool Hit, Missed;
  public static long[] SeenJob; public static string[] SeenAll;

  static string Look(string path) {
    var f = new FileInfo(path);
    return f.Exists ? f.Length + "|" + f.LastWriteTimeUtc.Ticks + "|" + f.CreationTimeUtc.Ticks : Directory.Exists(path) ? "folder" : "";
  }
  static int Lines(string path) {
    try {
      using (var f = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
        int n = 0; for (int b; (b = f.ReadByte()) >= 0;) if (b == 10) n++;
        return n;
      }
    } catch (IOException) { return 0; } catch (UnauthorizedAccessException) { return 0; }
  }
  // before Start
  public static void StopAt(string path, int lines, bool hold) {
    string before = Look(path);
    watcher = new Thread(() => {
      while (!(lines > 0 ? Lines(path) >= lines : Look(path) != before)) if (State() != null) { Missed = true; return; }
      Freeze();
      if (State() != null) { Missed = true; return; }
      if (!hold) { SeenJob = InJob(); SeenAll = All(); Kill(); }
      Hit = true;
    }) { IsBackground = true, Priority = ThreadPriority.Highest };
  }
  public static void Go() { NtResumeProcess(process); }

  public static object State() { uint code; if (WaitForSingleObject(process, 0) != 0) return null; GetExitCodeProcess(process, out code); return (long)code; }
  public static void Freeze() { NtSuspendProcess(process); }
  public static void Kill() { if (State() == null) Check(TerminateProcess(process, 1)); WaitForSingleObject(process, 5000); }
  public static void Ask() { Check(GenerateConsoleCtrlEvent(1, pid)); }
  public static void End() { TerminateJobObject(job, 1); }

  public static long[] InJob() {
    int size = 8 + 4096 * IntPtr.Size; IntPtr info = Marshal.AllocHGlobal(size);
    Check(QueryInformationJobObject(job, 3, info, size, IntPtr.Zero));
    var ids = new long[Marshal.ReadInt32(info, 4)];
    for (int i = 0; i < ids.Length; i++) ids[i] = Marshal.ReadIntPtr(info, 8 + i * IntPtr.Size).ToInt64();
    Marshal.FreeHGlobal(info); return ids;
  }

  // id, parent's id, when it started (0 when that can't be read), program
  public static string[] All() {
    var all = new List<string>(); IntPtr s = CreateToolhelp32Snapshot(2, 0);
    var e = new Entry(); e.size = Marshal.SizeOf(e);
    for (bool more = Process32FirstW(s, ref e); more; more = Process32NextW(s, ref e)) {
      long start = 0, x, y, z; IntPtr p = OpenProcess(0x1000, false, e.pid);
      if (p != IntPtr.Zero) { GetProcessTimes(p, out start, out x, out y, out z); CloseHandle(p); }
      all.Add(e.pid + "|" + e.parent + "|" + start + "|" + e.exe);
    }
    CloseHandle(s); return all.ToArray();
  }
}
'@
function Reply($x) { [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 5 -InputObject $x)); [Console]::Out.Flush() }
function Look { @{ job = @([Job]::InJob()); all = @([Job]::All()) } }
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    if ($line.StartsWith('{')) {
      $p = ConvertFrom-Json $line
      $env_ = [string[]]@($p.env.PSObject.Properties | ForEach-Object { "$($_.Name)=$($_.Value)" })
      $before = @([Job]::All())
      if ($p.stopAt) { [Job]::StopAt($p.stopAt.path, [int]$p.stopAt.lines, [bool]$p.stopAt.hold) }
      Reply @{ pid = [Job]::Start($p.exe, [string[]]@($p.args), $p.cwd, $env_, $p.out, $p.err); before = $before }
      continue
    }
    $word, $rest = $line -split ' '
    switch ($word) {
      'state' { Reply @{ code = [Job]::State() } }
      'list' { Reply (Look) }
      'kill' { [Job]::Freeze(); $seen = Look; [Job]::Kill(); Reply $seen }
      'stopped' { Reply @{ stopped = $(if ([Job]::Hit) { $true } elseif ([Job]::Missed) { $false } else { $null }); job = @([Job]::SeenJob); all = @([Job]::SeenAll) } }
      'go' { [Job]::Go(); Reply @{} }
      'ask' { [Job]::Ask(); Reply @{} }
      'commands' { Reply @{ of = @($rest | ForEach-Object { $id = $_; $c = Get-CimInstance Win32_Process -Filter "ProcessId=$id"; @{ pid = [int]$id; command = [string]$c.CommandLine } }) } }
      'end' { [Job]::End(); Reply @{} }
    }
  } catch { Reply @{ error = "$($_.Exception.Message)" } }
}
