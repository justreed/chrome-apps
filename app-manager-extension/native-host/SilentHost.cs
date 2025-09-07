using System;
using System.Diagnostics;
using System.IO;

class SilentHost
{
    static void Main()
    {
        try
        {
            // Get the directory of this executable
            string exePath = System.Reflection.Assembly.GetExecutingAssembly().Location;
            string exeDir = Path.GetDirectoryName(exePath);
            
            // Setup the Python process
            ProcessStartInfo psi = new ProcessStartInfo
            {
                FileName = @"C:\Users\justi\AppData\Local\Programs\Python\Python312\pythonw.exe",
                Arguments = "\"" + Path.Combine(exeDir, "host.py") + "\"",
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            
            using (Process process = Process.Start(psi))
            {
                // Pass through stdin/stdout for Chrome native messaging
                var inputTask = Console.OpenStandardInput().CopyToAsync(process.StandardInput.BaseStream);
                var outputTask = process.StandardOutput.BaseStream.CopyToAsync(Console.OpenStandardOutput());
                
                process.WaitForExit();
            }
        }
        catch (Exception ex)
        {
            // Silent fail - no console output
        }
    }
}