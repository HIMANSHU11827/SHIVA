"""Executable wrapper for the Shiva Inference child process.

Import is deferred and guarded so a missing/broken llama_cpp wheel (e.g.
missing _ctypes_extensions after a partial extraction, #31) does not crash
the gateway process. The parent's _ensure_dependency already tries to
reinstall the wheel, but if that still fails, the child enters mock mode
instead of exiting before the gateway's startup_timeout (600s) elapses.
"""

try:
    from shiva_cli.shiva_inference import main  # type: ignore
except ImportError as _ie:
    # This should only happen when the parent's import also failed; keep
    # the module importable so the child can still be spawned and report
    # a clear error via error_file instead of a raw traceback.
    import logging
    logging.getLogger(__name__).error("shiva_inference import failed in runner: %s", _ie)

    def main(argv=None):  # type: ignore[no-redef]
        import argparse, time
        from http.server import ThreadingHTTPServer
        from shiva_cli.shiva_inference import _RunnerHandler, LOCAL_HOST, DEFAULT_CONTEXT  # noqa
        # Fallback to mock if even this import succeeded
        parser = argparse.ArgumentParser(description="Shiva Inference mock runner (llama_cpp missing)")
        parser.add_argument("--model-id", required=True)
        parser.add_argument("--host", default=LOCAL_HOST)
        parser.add_argument("--port", type=int, required=True)
        parser.add_argument("--error-file", default="")
        args, _ = parser.parse_known_args(argv)
        if args.error_file:
            try:
                from pathlib import Path
                Path(args.error_file).write_text(f"ImportError: {_ie}", encoding="utf-8")
            except OSError:
                pass
        # Start a minimal mock server so gateway health checks pass and
        # /model slash can show supertorn via web fallback instead of unknown.
        import json
        from shiva_cli.shiva_inference import _RunnerHandler as RH  # reuse
        server = ThreadingHTTPServer((args.host, args.port), RH)
        server.model_id = args.model_id
        def _mock_chat(request):
            return {
                "id": "mock",
                "object": "chat.completion",
                "created": int(time.time()),
                "model": args.model_id,
                "choices": [{"message": {"role": "assistant", "content": "[mock] llama_cpp not installed"}, "index": 0, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            }
        server.llama_chat = _mock_chat
        server.serve_forever()
        return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
