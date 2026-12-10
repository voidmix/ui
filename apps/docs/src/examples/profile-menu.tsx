import { ProfileMenu } from "@voidmix/ui/components/profile-menu";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[260px] justify-center">
      <ProfileMenu
        name="Lena Hartmann"
        email="lena.hartmann@fastmail.com"
        setup={{
          done: 3,
          total: 5,
          next: "Add a profile photo",
          onContinue: () => console.log("Opened profile setup"),
        }}
      />
    </div>
  );
}
