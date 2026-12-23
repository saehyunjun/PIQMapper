"""The real server on a throwaway library with the stand-in engine and selector, for tests/browser.mjs."""
import sys
import test_server as t
t.server.selector = t.FakeSelector()
t.library.MUSEUM = t.Path(t.TMP.name) / "no-museum"
(t.Path(t.TMP.name) / "ball.jpg").write_bytes(t.photo())
print(t.TMP.name, flush=True)
sys.argv = ["server.py", "--port", sys.argv[1]]
t.server.main()
