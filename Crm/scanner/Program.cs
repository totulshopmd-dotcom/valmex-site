using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace ValmexScannerBridge
{
    internal static class Program
    {
        private const string Prefix = "http://127.0.0.1:17832/";
        private static readonly string[] AllowedOrigins = {
            "https://valmex.md", "https://www.valmex.md",
            "https://totulshopmd-dotcom.github.io"
        };
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 16 * 1024 * 1024 };

        [STAThread]
        private static void Main()
        {
            using (var listener = new HttpListener())
            {
                listener.Prefixes.Add(Prefix);
                try { listener.Start(); }
                catch (Exception ex) {
                    Console.WriteLine("Nu pot porni serviciul local: " + ex.Message);
                    Console.WriteLine("Rulează Install-URLACL.bat ca Administrator, apoi pornește din nou.");
                    Console.ReadKey(); return;
                }
                Console.WriteLine("VALMEX Scanner Bridge activ pe " + Prefix);
                Console.WriteLine("Lasă această fereastră deschisă cât timp folosești scanarea din CRM.");
                while (listener.IsListening)
                {
                    HttpListenerContext context;
                    try { context = listener.GetContext(); }
                    catch { break; }
                    Task.Run(() => Handle(context));
                }
            }
        }

        private static void Handle(HttpListenerContext c)
        {
            try
            {
                string origin = c.Request.Headers["Origin"] ?? "";
                if (origin.Length > 0 && !AllowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase))
                {
                    c.Response.StatusCode = 403; Write(c, new { error = "Origine neautorizată." }); return;
                }
                if (origin.Length > 0) c.Response.Headers["Access-Control-Allow-Origin"] = origin;
                c.Response.Headers["Vary"] = "Origin";
                c.Response.Headers["Access-Control-Allow-Private-Network"] = "true";
                c.Response.Headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
                c.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type";
                if (c.Request.HttpMethod == "OPTIONS") { c.Response.StatusCode = 204; c.Response.Close(); return; }

                string path = c.Request.Url.AbsolutePath.TrimEnd('/').ToLowerInvariant();
                if (c.Request.HttpMethod == "GET" && (path == "" || path == "/health"))
                {
                    var scanners = GetScanners();
                    Write(c, new { ok = true, app = "VALMEX Scanner Bridge", version = "1.0.0", scannerCount = scanners.Length, scanners });
                    return;
                }
                if (c.Request.HttpMethod == "POST" && path == "/scan")
                {
                    var body = new StreamReader(c.Request.InputStream, c.Request.ContentEncoding).ReadToEnd();
                    var args = Json.Deserialize<ScanRequest>(body) ?? new ScanRequest();
                    int dpi = Math.Max(150, Math.Min(600, args.dpi <= 0 ? 300 : args.dpi));
                    var image = Scan(dpi);
                    Write(c, new { ok = true, mimeType = "image/jpeg", fileName = "scan-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".jpg", imageData = Convert.ToBase64String(image) });
                    return;
                }
                c.Response.StatusCode = 404; Write(c, new { error = "Rută necunoscută." });
            }
            catch (Exception ex)
            {
                try { c.Response.StatusCode = 500; Write(c, new { error = ex.Message }); } catch { }
            }
        }

        private static object[] GetScanners()
        {
            Type managerType = Type.GetTypeFromProgID("WIA.DeviceManager");
            if (managerType == null) return new object[0];
            dynamic manager = Activator.CreateInstance(managerType);
            var result = new System.Collections.Generic.List<object>();
            foreach (dynamic info in manager.DeviceInfos)
            {
                try { if (Convert.ToInt32(info.Type) == 1) result.Add(new { name = Convert.ToString(info.Properties["Name"].get_Value()), id = Convert.ToString(info.DeviceID) }); }
                catch { }
            }
            return result.ToArray();
        }

        private static byte[] Scan(int dpi)
        {
            Type managerType = Type.GetTypeFromProgID("WIA.DeviceManager");
            if (managerType == null) throw new InvalidOperationException("Windows Image Acquisition (WIA) nu este disponibil pe acest calculator.");
            dynamic manager = Activator.CreateInstance(managerType);
            dynamic infoFound = null;
            foreach (dynamic info in manager.DeviceInfos)
            {
                try { if (Convert.ToInt32(info.Type) == 1) { infoFound = info; break; } } catch { }
            }
            if (infoFound == null) throw new InvalidOperationException("Nu a fost detectat niciun scanner WIA. Verifică alimentarea, cablul USB și driverul HP Smart Tank 520.");
            dynamic device = infoFound.Connect();
            if (device.Items.Count < 1) throw new InvalidOperationException("Scannerul nu a expus suprafața de scanare.");
            dynamic item = device.Items[1];
            SetWiaProperty(item, "6147", dpi);
            SetWiaProperty(item, "6148", dpi);
            SetWiaProperty(item, "6146", 1);
            string temp = Path.Combine(Path.GetTempPath(), "valmex-scan-" + Guid.NewGuid().ToString("N") + ".jpg");
            try
            {
                dynamic image = item.Transfer("{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}");
                image.SaveFile(temp);
                return File.ReadAllBytes(temp);
            }
            finally { try { if (File.Exists(temp)) File.Delete(temp); } catch { } }
        }

        private static void SetWiaProperty(dynamic item, string id, int value)
        {
            try { item.Properties[id].set_Value(value); } catch { }
        }

        private static void Write(HttpListenerContext c, object value)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(value));
            c.Response.ContentType = "application/json; charset=utf-8";
            c.Response.ContentEncoding = Encoding.UTF8;
            c.Response.ContentLength64 = bytes.Length;
            c.Response.OutputStream.Write(bytes, 0, bytes.Length);
            c.Response.Close();
        }

        private sealed class ScanRequest { public int dpi { get; set; } }
    }
}