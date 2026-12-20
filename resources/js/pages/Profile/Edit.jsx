import { Card } from '../../components/ui';
import DeleteUserForm from '../../components/profile/DeleteUserForm';
import UpdatePasswordForm from '../../components/profile/UpdatePasswordForm';
import UpdateProfileInformationForm from '../../components/profile/UpdateProfileInformationForm';
import AppLayout from '../../layouts/AppLayout';

export default function Edit({ mustVerifyEmail, status }) {
    return (
        <AppLayout title="Profile" header={<h1 className="text-xl font-semibold text-slate-900">Profile</h1>}>
            <div className="max-w-2xl space-y-6">
                <Card>
                    <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
                </Card>
                <Card>
                    <UpdatePasswordForm />
                </Card>
                <Card>
                    <DeleteUserForm />
                </Card>
            </div>
        </AppLayout>
    );
}
