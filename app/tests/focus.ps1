param([string]$Exe, [string]$Data)
# Starts the app with its own data folder and sends focus messages in the states a file dialog causes.
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class W {
  public delegate bool CB(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CB c, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool EnableWindow(IntPtr h, bool e);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
  public static IntPtr Find(uint pid) { IntPtr f = IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h, out p); if (p==pid) { var s=new StringBuilder(99); GetWindowText(h,s,99); if (s.ToString()=="Aetox Astro") f=h; } return true; }, IntPtr.Zero); return f; }
}
'@
New-Item -ItemType Directory -Force $Data | Out-Null
$env:APPDATA = $Data
$p = Start-Process -FilePath $Exe -PassThru
$h = [IntPtr]::Zero
foreach ($i in 1..40) { Start-Sleep -Milliseconds 300; if ($p.HasExited) { break }; $h = [W]::Find($p.Id); if ($h -ne [IntPtr]::Zero) { break } }
Start-Sleep 4
$r = [IntPtr]::Zero
function Step($name, $do) {
  if ($p.HasExited) { return }
  & $do | Out-Null
  foreach ($i in 1..5) { [W]::SendMessageTimeout($h, 0x0007, [IntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$r) | Out-Null }
  Start-Sleep -Milliseconds 700
  "{0}: {1}" -f $name, $(if ($p.HasExited) { "APP ENDED, code $($p.ExitCode)" } else { "alive" })
}
Step 'normal' { }
Step 'disabled, as under a dialog' { [W]::EnableWindow($h, $false) }
Step 'enabled again' { [W]::EnableWindow($h, $true) }
Step 'minimised' { [W]::ShowWindow($h, 6) }
Step 'hidden' { [W]::ShowWindow($h, 0) }
Step 'hidden and disabled' { [W]::EnableWindow($h, $false) }
Step 'back to normal' { [W]::EnableWindow($h, $true); [W]::ShowWindow($h, 9) }
if (-not $p.HasExited) { Stop-Process -Id $p.Id }
